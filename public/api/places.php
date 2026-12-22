<?php
/**
 * Real places for the holiday day-by-day plan.
 *
 *   GET /api/places.php?kind=photos&near=North%20Goa&names=Fort%20Aguada|Anjuna|Chapora%20Fort
 *       → { "photos": [ { "name", "title", "image", "desc", "url" } ] }  (only places Wikipedia has a photo of)
 *   GET /api/places.php?kind=food&places=Calangute|Baga|North%20Goa&country=India
 *       → { "place", "restaurants": [ { "name", "cuisine", "veg", "km", "url" } ] }
 *       (the first of the places that is a town or a sight is used; a whole district or state is too wide)
 *       Each restaurant says "pets": true when OpenStreetMap marks dogs as welcome (dog=yes / leashed / outside).
 *
 * For the cabs map (no Google key needed):
 *   GET /api/places.php?kind=search&q=Baga%20beach&lat=15.5&lng=73.8  → { "places": [ { "name", "address", "lat", "lng" } ] }  (Photon)
 *   GET /api/places.php?kind=reverse&lat=15.55&lng=73.75             → { "name", "address", "city", "country" }             (Photon)
 *   GET /api/places.php?kind=route&points=15.5,73.8;15.6,73.7         → { "km", "minutes", "path": [[lat, lng], …] }          (OSRM, by road)
 *
 * Sources: Wikipedia (page photos, CC licences, linked back) and OpenStreetMap (Nominatim to find the place,
 * Overpass for named restaurants within 3 km; data © OpenStreetMap contributors, ODbL). Both ask for an
 * identifying User-Agent and caching: every answer is cached on this server (photos 30 days, places 90
 * days, restaurants 14 days), so each one is fetched once and every visitor gets the cached copy.
 * Nothing about the visitor is sent to them. A failure returns an empty list (the page then shows none).
 */
declare(strict_types=1);

require_once __DIR__ . '/client-ip.php';

header('Content-Type: application/json; charset=utf-8');
header('X-Content-Type-Options: nosniff');
if (in_array((string) ($_SERVER['HTTP_ORIGIN'] ?? ''), ['https://localhost', 'capacitor://localhost'], true)) {
    header('Access-Control-Allow-Origin: ' . $_SERVER['HTTP_ORIGIN']);
    header('Vary: Origin');
}

const UA = 'TripGalileo/1.0 (+https://tripgalileo.com/contact)';
const PER_IP_PER_HOUR = 300; // uncached look-ups only (one long trip needs about 50)
const MAX_NAMES = 10;
const PLACE_RX = '/\\b(town|village|city|suburb|neighbourhood|quarter|district|beach|river|lake|fort|fortress|temple|church|cathedral|basilica|chapel|museum|palace|island|islands|mountain|hill|hills|peak|valley|falls|waterfall|park|garden|gardens|bridge|monument|memorial|mosque|shrine|market|bazaar|bay|harbour|port|cave|caves|reserve|sanctuary|national park|heritage|site|landmark|square|street|tower|mahal|ghat|lagoon|desert|dam|tomb|stupa|monastery|gurdwara|zoo|aquarium|resort town|state|country|region|archipelago|coast|cape|glacier|pass|canyon|gate|castle|cathedral|attraction|tourist)\\b/i';

function out(int $code, array $body): void
{
    http_response_code($code);
    header('Cache-Control: ' . ($code === 200 ? 'public, max-age=86400' : 'no-store'));
    echo json_encode($body, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES);
    exit;
}

function clean(string $s, int $max = 80): string
{
    $s = trim(preg_replace('/\s+/u', ' ', preg_replace('/[^\p{L}\p{N}\s\'’&.,()\-]/u', ' ', $s) ?? '') ?? '');
    return mb_substr($s, 0, $max);
}

$root = rtrim((string) ($_SERVER['DOCUMENT_ROOT'] ?? ''), '/');
$dir = $root !== '' ? dirname($root) . '/.tripgalileo-places-cache' : sys_get_temp_dir() . '/tg-places-cache';
if (!is_dir($dir)) @mkdir($dir, 0750, true);
if (!is_dir($dir) || !is_writable($dir)) $dir = sys_get_temp_dir();

function cached(string $key, int $ttl): ?array
{
    global $dir;
    $f = $dir . '/pl_' . md5($key) . '.json';
    if (!is_file($f) || filemtime($f) < time() - $ttl) return null;
    $v = json_decode((string) file_get_contents($f), true);
    return is_array($v) ? $v : null;
}

function keep(string $key, array $value): void
{
    global $dir;
    @file_put_contents($dir . '/pl_' . md5($key) . '.json', json_encode($value, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES), LOCK_EX);
}

/** one more uncached look-up for this visitor (a limit, so nobody can make us hammer the sources) */
function count_lookup(): void
{
    $rl = sys_get_temp_dir() . '/tg_rl_pl_' . md5(tg_client_ip());
    $hits = is_file($rl) && filemtime($rl) > time() - 3600 ? (int) file_get_contents($rl) : 0;
    if ($hits >= PER_IP_PER_HOUR) out(429, ['error' => 'rate_limited']);
    @file_put_contents($rl, (string) ($hits + 1));
}

function get_json(string $url, ?string $post = null, int $timeout = 12): ?array
{
    if (!function_exists('curl_init')) return null;
    $ch = curl_init($url);
    $opt = [CURLOPT_RETURNTRANSFER => true, CURLOPT_TIMEOUT => $timeout, CURLOPT_CONNECTTIMEOUT => 5, CURLOPT_USERAGENT => UA, CURLOPT_HTTPHEADER => ['Accept: application/json']];
    if ($post !== null) $opt += [CURLOPT_POST => true, CURLOPT_POSTFIELDS => $post];
    curl_setopt_array($ch, $opt);
    $body = curl_exec($ch);
    $code = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
    curl_close($ch);
    if (!is_string($body) || $code !== 200) return null;
    $j = json_decode($body, true);
    return is_array($j) ? $j : null;
}

/** Nominatim, at most about one request a second from this server (its usage policy), whoever asks */
function nominatim(array $q): ?array
{
    $lock = @fopen(sys_get_temp_dir() . '/tg_nominatim.lock', 'c+');
    if ($lock && flock($lock, LOCK_EX)) {
        $last = (float) stream_get_contents($lock);
        $wait = $last + 1.1 - microtime(true);
        if ($wait > 0 && $wait < 3) usleep((int) ($wait * 1e6));
        ftruncate($lock, 0);
        rewind($lock);
        fwrite($lock, (string) microtime(true));
        fflush($lock);
        flock($lock, LOCK_UN);
    }
    if ($lock) fclose($lock);
    $j = get_json('https://nominatim.openstreetmap.org/search?' . http_build_query($q + ['accept-language' => 'en']), null, 10);
    return is_array($j) && !isset($j['error']) ? $j : null;
}

if (($_SERVER['REQUEST_METHOD'] ?? 'GET') !== 'GET') out(405, ['error' => 'method']);
$kind = (string) ($_GET['kind'] ?? '');

// ---- photos of the places a day visits (Wikipedia, else Wikimedia Commons: free licences only)
/** how well a title names the place: all its words (or all but one of three or more), else 0 */
function name_score(string $name, string $title): float
{
    $words = array_values(array_unique(array_filter(preg_split('/[\s,.\-()]+/u', mb_strtolower($name)) ?: [], fn ($w) => mb_strlen($w) > 2 && !in_array($w, ['the', 'and', 'of', 'ki', 'ka'], true))));
    if (!$words) return 0;
    $title = mb_strtolower($title);
    $got = 0;
    foreach ($words as $w) if (mb_strpos($title, $w) !== false) $got++;
    $need = count($words) >= 3 ? count($words) - 1 : count($words);
    return $got >= $need ? $got / count($words) : 0;
}

function find_photo(string $name, string $near): ?array
{
    $api = fn (string $host, array $q) => get_json("https://$host/w/api.php?" . http_build_query($q + ['action' => 'query', 'format' => 'json', 'formatversion' => 2]));
    $failed = false;
    foreach (array_unique([trim($name . ' ' . $near), $name]) as $q) {
        $j = $api('en.wikipedia.org', ['redirects' => 1, 'generator' => 'search', 'gsrsearch' => $q, 'gsrlimit' => 6, 'gsrnamespace' => 0,
            'prop' => 'pageimages|description', 'piprop' => 'thumbnail', 'pithumbsize' => 480]);
        if ($j === null || isset($j['error'])) { $failed = true; continue; } // busy or down: try again next time
        $best = null;
        $bs = 0;
        foreach (($j['query']['pages'] ?? []) as $pg) {
            if (!is_array($pg) || empty($pg['thumbnail']['source'])) continue;
            $sc = name_score($name, (string) $pg['title']) * 10 - (int) ($pg['index'] ?? 9) * 0.1;
            // the article must be about a place (its description says so, or names where it is)
            $about = (string) ($pg['description'] ?? '') . ' ' . (string) $pg['title'];
            $placeish = preg_match(PLACE_RX, $about) || ($near !== '' && name_score($near, $about) > 0);
            if (!$placeish) continue;
            if ($sc > 0 && $sc > $bs) { $bs = $sc; $best = $pg; }
        }
        if ($best) return ['ok' => true, 'title' => (string) $best['title'], 'image' => (string) $best['thumbnail']['source'], 'desc' => mb_substr((string) ($best['description'] ?? ''), 0, 90),
            'url' => 'https://en.wikipedia.org/wiki/' . rawurlencode(str_replace(' ', '_', (string) $best['title'])), 'credit' => 'Wikipedia'];
    }
    foreach (array_unique([trim($name . ' ' . $near), $name]) as $q) {
        $j = $api('commons.wikimedia.org', ['generator' => 'search', 'gsrsearch' => $q . ' filetype:bitmap', 'gsrlimit' => 8, 'gsrnamespace' => 6,
            'prop' => 'imageinfo', 'iiprop' => 'url|extmetadata', 'iiextmetadatafilter' => 'LicenseShortName', 'iiurlwidth' => 480]);
        if ($j === null || isset($j['error'])) { $failed = true; continue; } // busy or down: try again next time
        $best = null;
        $bs = 0;
        foreach (($j['query']['pages'] ?? []) as $pg) {
            $ii = $pg['imageinfo'][0] ?? null;
            $lic = (string) ($ii['extmetadata']['LicenseShortName']['value'] ?? '');
            if (!$ii || empty($ii['thumburl']) || !preg_match('/^(cc|public domain|pd)/i', $lic)) continue;
            $sc = name_score($name, preg_replace('/^File:|\.\w+$/', '', (string) $pg['title'])) * 10 - (int) ($pg['index'] ?? 9) * 0.1;
            if ($sc > 0 && $sc > $bs) { $bs = $sc; $best = $pg + ['lic' => $lic]; }
        }
        if ($best) return ['ok' => true, 'title' => preg_replace('/^File:|\.\w+$/', '', (string) $best['title']), 'image' => (string) $best['imageinfo'][0]['thumburl'], 'desc' => '',
            'url' => (string) ($best['imageinfo'][0]['descriptionurl'] ?? 'https://commons.wikimedia.org/'), 'credit' => 'Wikimedia Commons · ' . $best['lic']];
    }
    return $failed ? null : ['ok' => false]; // null: a source did not answer, so nothing is kept and it is tried again next time
}

if ($kind === 'photos') {
    $near = clean((string) ($_GET['near'] ?? ''), 60);
    $names = array_values(array_unique(array_filter(array_map(fn ($n) => clean($n), explode('|', (string) ($_GET['names'] ?? ''))), fn ($n) => mb_strlen($n) >= 3)));
    $names = array_slice($names, 0, MAX_NAMES);
    $photos = [];
    foreach ($names as $name) {
        $key = 'ph5|' . mb_strtolower($name . '|' . $near);
        $hit = cached($key, 30 * 86400);
        if ($hit !== null && empty($hit['ok']) && is_file($dir . '/pl_' . md5($key) . '.json') && filemtime($dir . '/pl_' . md5($key) . '.json') < time() - 7 * 86400) $hit = null; // no photo found: look again after a week
        if ($hit === null) {
            count_lookup();
            $hit = find_photo($name, $near);
            if ($hit !== null) keep($key, $hit);
        }
        if (!empty($hit['ok'])) $photos[] = ['name' => $name, 'title' => $hit['title'], 'image' => $hit['image'], 'desc' => $hit['desc'], 'url' => $hit['url'], 'credit' => $hit['credit'] ?? 'Wikipedia'];
    }
    out(200, ['photos' => $photos]);
}

// ---- restaurants near the day's place (OpenStreetMap)
if ($kind === 'food') {
    $country = clean((string) ($_GET['country'] ?? ''), 40);
    $places = array_values(array_filter(array_map(fn ($n) => clean($n, 60), explode('|', (string) ($_GET['places'] ?? ($_GET['place'] ?? '')))), fn ($n) => mb_strlen($n) >= 2));
    $places = array_slice($places, 0, 4);
    if (!$places) out(400, ['error' => 'places']);
    $fkey = 'food4|' . mb_strtolower(implode('|', $places) . '|' . $country);
    $hit = cached($fkey, 14 * 86400);
    if ($hit !== null) out(200, $hit);
    count_lookup();

    // the first place that is a town, a neighbourhood or a sight (Nominatim place_rank 13+), else the last one found
    $geo = null;
    $place = $places[0];
    foreach ($places as $pl) {
        $gkey = 'geo|' . mb_strtolower($pl . '|' . $country);
        $g1 = cached($gkey, 90 * 86400);
        if ($g1 === null) {
            $g = nominatim(['q' => trim($pl . ($country ? ', ' . $country : '')), 'format' => 'json', 'limit' => 1]);
            if ($g === null) continue;
            $g1 = isset($g[0]['lat']) ? ['lat' => (float) $g[0]['lat'], 'lon' => (float) $g[0]['lon'], 'rank' => (int) ($g[0]['place_rank'] ?? 0)] : ['none' => true];
            keep($gkey, $g1);
        }
        if (!empty($g1['none'])) continue;
        $geo = $g1;
        $place = $pl;
        if (($g1['rank'] ?? 0) >= 13) break;
    }
    $asElements = fn (array $n) => ['elements' => array_map(fn ($r) => [
        'type' => (string) ($r['osm_type'] ?? 'node'), 'id' => (int) ($r['osm_id'] ?? 0), 'lat' => (float) ($r['lat'] ?? 0), 'lon' => (float) ($r['lon'] ?? 0),
        'tags' => array_merge(is_array($r['extratags'] ?? null) ? $r['extratags'] : [], ['name' => (string) ($r['name'] ?? '')])
    ], $n)];
    $o = null;
    $wide = $geo === null || ($geo['rank'] ?? 0) < 13;
    if ($wide) {
        // a wide area only (a district, a state: "North Goa"): restaurants anywhere in it, by name search
        $n = nominatim(['q' => 'restaurants in ' . $place . ($country ? ', ' . $country : ''), 'format' => 'jsonv2', 'limit' => 40, 'extratags' => 1]);
        if (is_array($n) && count($n) >= 3) {
            $o = $asElements($n);
            if ($geo === null) $geo = ['lat' => (float) ($n[0]['lat'] ?? 0), 'lon' => (float) ($n[0]['lon'] ?? 0)];
        }
    }
    if ($geo === null) out(200, ['place' => $places[0], 'restaurants' => []]);

    $lat = round((float) $geo['lat'], 5);
    $lon = round((float) $geo['lon'], 5);
    // restaurants in a box about 3 km around the place (Nominatim: quick), else from Overpass (slower, richer)
    if ($o === null) {
        $d = 0.027;
        $n = nominatim(['amenity' => 'restaurant', 'viewbox' => ($lon - $d) . ',' . ($lat + $d) . ',' . ($lon + $d) . ',' . ($lat - $d), 'bounded' => 1, 'format' => 'jsonv2', 'limit' => 40, 'extratags' => 1]);
        if (is_array($n) && count($n) >= 4) $o = $asElements($n);
    }
    if ($o === null) {
        $ql = "[out:json][timeout:10];(node[\"amenity\"=\"restaurant\"][\"name\"](around:3000,$lat,$lon);way[\"amenity\"=\"restaurant\"][\"name\"](around:3000,$lat,$lon););out center tags 80;";
        foreach (['https://overpass.kumi.systems/api/interpreter', 'https://overpass-api.de/api/interpreter'] as $mirror) {
            $o = get_json($mirror, 'data=' . rawurlencode($ql), 7);
            if ($o !== null && !empty($o['elements'])) break;
            $o = null;
        }
    }
    if ($o === null) out(200, ['place' => $place, 'restaurants' => []]); // nothing kept: tried again next time

    $list = [];
    foreach ($o['elements'] ?? [] as $e) {
        $t = $e['tags'] ?? [];
        $name = (string) ($t['name:en'] ?? $t['name'] ?? '');
        if ($name === '' || mb_strlen($name) > 60) continue;
        $la = (float) ($e['lat'] ?? $e['center']['lat'] ?? 0);
        $lo = (float) ($e['lon'] ?? $e['center']['lon'] ?? 0);
        $km = round(6371 * 2 * asin(sqrt(sin(deg2rad($la - $lat) / 2) ** 2 + cos(deg2rad($lat)) * cos(deg2rad($la)) * sin(deg2rad($lo - $lon) / 2) ** 2)), 1);
        $cuisine = ucwords(str_replace(['_', ';'], [' ', ', '], (string) ($t['cuisine'] ?? '')));
        $vegTag = (string) ($t['diet:vegetarian'] ?? '');
        $veg = in_array($vegTag, ['yes', 'only'], true) || stripos($cuisine, 'vegetarian') !== false;
        // places with more details (cuisine, hours, website, phone) are usually established ones: first
        $score = (isset($t['dog']) ? 1 : 0) + (isset($t['cuisine']) ? 3 : 0) + (isset($t['opening_hours']) ? 2 : 0) + (isset($t['website']) || isset($t['contact:website']) ? 2 : 0) + (isset($t['phone']) || isset($t['contact:phone']) ? 1 : 0) - $km / 2;
        if ($wide) $km = 0.0;
        $pets = in_array((string) ($t['dog'] ?? ''), ['yes', 'leashed', 'outside'], true);
        $list[] = ['name' => $name, 'cuisine' => mb_substr($cuisine, 0, 50), 'veg' => $veg, 'vegOnly' => $vegTag === 'only', 'pets' => $pets, 'km' => $wide ? null : $km, 'url' => 'https://www.openstreetmap.org/' . ($e['type'] ?? 'node') . '/' . (int) ($e['id'] ?? 0), 's' => $score];
    }
    usort($list, fn ($a, $b) => $b['s'] <=> $a['s']);
    $seen = [];
    $top = [];
    foreach ($list as $r) {
        $k = mb_strtolower($r['name']);
        if (isset($seen[$k])) continue;
        $seen[$k] = true;
        unset($r['s']);
        $top[] = $r;
        if (count($top) >= 12) break;
    }
    $res = ['place' => $place, 'restaurants' => $top];
    if ($top) keep($fkey, $res);
    out(200, $res);
}

// ---- the cabs map: search a place, name a point, the road route (open data; no key)
/** a point from the query: two numbers in range, else null */
function point_of($lat, $lng): ?array
{
    if (!is_numeric($lat) || !is_numeric($lng)) return null;
    $a = round((float) $lat, 6);
    $b = round((float) $lng, 6);
    return abs($a) <= 90 && abs($b) <= 180 && ($a != 0.0 || $b != 0.0) ? [$a, $b] : null;
}
/** a Photon feature as a place: its name, a short address, its point */
function photon_place(array $f): ?array
{
    $p = $f['properties'] ?? [];
    $c = $f['geometry']['coordinates'] ?? null;
    if (!is_array($c) || count($c) < 2) return null;
    $name = (string) ($p['name'] ?? '');
    $street = trim(((string) ($p['housenumber'] ?? '')) . ' ' . ((string) ($p['street'] ?? '')));
    $parts = array_values(array_unique(array_filter([$street, (string) ($p['district'] ?? ''), (string) ($p['city'] ?? ($p['town'] ?? ($p['village'] ?? ''))), (string) ($p['state'] ?? ''), (string) ($p['country'] ?? '')], fn ($x) => $x !== '' && $x !== $name)));
    if ($name === '') $name = $street !== '' ? $street : (string) ($parts[0] ?? '');
    if ($name === '') return null;
    return [
        'name' => mb_substr($name, 0, 120), 'address' => mb_substr(implode(', ', $parts), 0, 200),
        'city' => (string) ($p['city'] ?? ($p['town'] ?? ($p['village'] ?? ($p['county'] ?? '')))), 'country' => (string) ($p['country'] ?? ''),
        'lat' => round((float) $c[1], 6), 'lng' => round((float) $c[0], 6)
    ];
}

if ($kind === 'search') {
    $q = clean((string) ($_GET['q'] ?? ''), 100);
    if (mb_strlen($q) < 2) out(400, ['error' => 'q']);
    $near = point_of($_GET['lat'] ?? null, $_GET['lng'] ?? null);
    $skey = 'srch1|' . mb_strtolower($q) . '|' . ($near ? round($near[0], 1) . ',' . round($near[1], 1) : '');
    $hit = cached($skey, 7 * 86400);
    if ($hit !== null) out(200, $hit);
    count_lookup();
    $args = ['q' => $q, 'limit' => 7, 'lang' => 'en'];
    if ($near) $args += ['lat' => $near[0], 'lon' => $near[1], 'location_bias_scale' => 0.4];
    $j = get_json('https://photon.komoot.io/api/?' . http_build_query($args), null, 8);
    if ($j === null) out(200, ['places' => []]);
    $list = [];
    foreach ($j['features'] ?? [] as $f) {
        $pl = is_array($f) ? photon_place($f) : null;
        if ($pl) $list[] = $pl;
    }
    $res = ['places' => $list];
    if ($list) keep($skey, $res);
    out(200, $res);
}

if ($kind === 'reverse') {
    $pt = point_of($_GET['lat'] ?? null, $_GET['lng'] ?? null);
    if (!$pt) out(400, ['error' => 'point']);
    $rkey = 'rev1|' . round($pt[0], 4) . ',' . round($pt[1], 4);
    $hit = cached($rkey, 30 * 86400);
    if ($hit !== null) out(200, $hit);
    count_lookup();
    $j = get_json('https://photon.komoot.io/reverse?' . http_build_query(['lat' => $pt[0], 'lon' => $pt[1], 'limit' => 1, 'lang' => 'en']), null, 8);
    $pl = is_array($j['features'][0] ?? null) ? photon_place($j['features'][0]) : null;
    if (!$pl) out(200, ['name' => '', 'address' => '', 'city' => '', 'country' => '']);
    unset($pl['lat'], $pl['lng']);
    keep($rkey, $pl);
    out(200, $pl);
}

if ($kind === 'route') {
    $pts = [];
    foreach (array_slice(explode(';', (string) ($_GET['points'] ?? '')), 0, 6) as $raw) {
        $xy = explode(',', $raw);
        $pt = point_of($xy[0] ?? null, $xy[1] ?? null);
        if ($pt) $pts[] = $pt;
    }
    if (count($pts) < 2) out(400, ['error' => 'points']);
    $rkey = 'route1|' . implode(';', array_map(fn ($p) => round($p[0], 4) . ',' . round($p[1], 4), $pts));
    $hit = cached($rkey, 7 * 86400);
    if ($hit !== null) out(200, $hit);
    count_lookup();
    $coords = implode(';', array_map(fn ($p) => $p[1] . ',' . $p[0], $pts));
    $j = get_json('https://router.project-osrm.org/route/v1/driving/' . $coords . '?overview=simplified&geometries=geojson&steps=false', null, 10);
    $r = $j['routes'][0] ?? null;
    if (!is_array($r) || ($j['code'] ?? '') !== 'Ok') out(200, ['km' => null, 'minutes' => null, 'path' => []]);
    $path = array_map(fn ($c) => [round((float) $c[1], 5), round((float) $c[0], 5)], $r['geometry']['coordinates'] ?? []);
    $res = ['km' => round(((float) $r['distance']) / 1000, 1), 'minutes' => (int) ceil(((float) $r['duration']) / 60), 'path' => $path];
    keep($rkey, $res);
    out(200, $res);
}

out(400, ['error' => 'kind']);
