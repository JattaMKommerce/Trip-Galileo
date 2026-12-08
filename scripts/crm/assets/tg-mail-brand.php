<?php
/**
 * TripGalileo CRM: the business layout every email from the CRM goes out in.
 *
 * crmSendMail() (config/function.php) passes each email's HTML through tgMailBrand() just before
 * sending: the TripGalileo logo on top, the message in a white card, and the company's details at the
 * bottom (from Settings > Organization profile: address, phone, email, website, GSTIN) with the
 * business and support addresses. Built from tables with inline styles, the way Gmail, Outlook and
 * phone mail apps show it reliably.
 *
 *  - An email already in this layout (marker data-tg-mail) is left as it is.
 *  - A full HTML document (its own <html><body>) gets the header and footer inside its <body>.
 */

if (!function_exists('tgMailBrand')) {

function tgMailBrandH($v) { return htmlspecialchars(trim((string) $v), ENT_QUOTES, 'UTF-8'); }

/** the company's details from the organization profile (read once per request) */
function tgMailBrandOrg()
{
    static $org = null;
    if ($org !== null) return $org;
    $org = array();
    try {
        if (function_exists('tableExists') && tableExists('organization_profile') && function_exists('crmRow')) {
            $row = crmRow('select * from organization_profile order by id asc limit 1');
            if (is_array($row)) $org = $row;
        }
    } catch (\Throwable $e) {
        $org = array();
    }
    return $org;
}

function tgMailBrandParts()
{
    $o = tgMailBrandOrg();
    $g = function ($k) use ($o) { return isset($o[$k]) ? trim((string) $o[$k]) : ''; };

    $name = $g('organization_name');
    $legal = ($name !== '' && stripos('tripgalileo', str_replace(' ', '', $name)) === false) ? $name : '';

    // the address, then city / state / country only where the address does not already say them
    // (allowing for a small spelling difference, e.g. "Banglore" next to "Bangalore")
    $addr = array();
    foreach (array('address', 'address_line1', 'address_line2', 'city', 'state', 'country') as $k) {
        $v = rtrim($g($k), " \t,.");
        if ($v === '') continue;
        $have = strtolower(implode(' ', $addr));
        if ($have !== '' && strpos($have, strtolower($v)) !== false) continue;
        $near = false;
        if (strlen($v) >= 5 && strpos($v, ' ') === false) {
            foreach (preg_split('/[^a-z]+/', $have) as $w) {
                if ($w !== '' && abs(strlen($w) - strlen($v)) <= 2 && levenshtein($w, strtolower($v)) <= 2) { $near = true; break; }
            }
        }
        if (!$near) $addr[] = $v;
    }
    $pin = $g('pincode') !== '' ? $g('pincode') : ($g('zip') !== '' ? $g('zip') : $g('postal_code'));
    $address = implode(', ', $addr);
    // the pincode, unless the address already ends with it or has it inside ("... Bangalore - 560055")
    if ($pin !== '' && strpos(str_replace(' ', '', $address), str_replace(' ', '', $pin)) === false) $address .= ($address !== '' ? ' - ' : '') . $pin;

    $phone = $g('phone') !== '' ? $g('phone') : $g('mobile');
    if ($phone !== '' && preg_match('/^\d{10}$/', $phone)) $phone = '+91 ' . substr($phone, 0, 5) . ' ' . substr($phone, 5);

    $site = $g('website') !== '' ? $g('website') : 'https://tripgalileo.com/';
    if (!preg_match('#^https?://#i', $site)) $site = 'https://' . $site;
    $siteLabel = rtrim(preg_replace('#^https?://(www\.)?#i', '', $site), '/');

    $gst = $g('gst_no') !== '' ? $g('gst_no') : $g('gstin');

    return array('legal' => $legal, 'address' => $address, 'phone' => $phone, 'email' => $g('email'), 'site' => $site, 'site_label' => $siteLabel, 'gst' => $gst);
}

function tgMailBrandHeader()
{
    return '<tr><td style="background:#26233A;padding:22px 28px;text-align:center;border-radius:12px 12px 0 0;">'
        . '<a href="https://tripgalileo.com/" style="text-decoration:none;"><img src="https://tripgalileo.com/images/brand/tripgalileo-logo.png" width="220" height="50" alt="TripGalileo" style="display:inline-block;border:0;outline:none;width:220px;max-width:70%;height:auto;"></a>'
        . '</td></tr>'
        . '<tr><td style="height:4px;line-height:4px;font-size:0;background:#5D5699;">&nbsp;</td></tr>';
}

function tgMailBrandFooter()
{
    $p = tgMailBrandParts();
    $h = 'tgMailBrandH';
    $muted = 'color:#6B6880;';
    $link = 'color:#5D5699;text-decoration:none;';

    $lines = array();
    $lines[] = '<div style="font-size:15px;font-weight:bold;color:#26233A;margin:0 0 6px;">TripGalileo' . ($p['legal'] !== '' ? ' <span style="font-weight:normal;' . $muted . 'font-size:13px;">(' . $h($p['legal']) . ')</span>' : '') . '</div>';
    if ($p['address'] !== '') $lines[] = '<div style="' . $muted . 'margin:0 0 6px;">' . $h($p['address']) . '</div>';

    $contact = array();
    if ($p['phone'] !== '') $contact[] = 'Phone: <a href="tel:' . $h(preg_replace('/[^\d+]/', '', $p['phone'])) . '" style="' . $link . '">' . $h($p['phone']) . '</a>';
    if ($p['email'] !== '') $contact[] = 'Email: <a href="mailto:' . $h($p['email']) . '" style="' . $link . '">' . $h($p['email']) . '</a>';
    $contact[] = '<a href="' . $h($p['site']) . '" style="' . $link . '">' . $h($p['site_label']) . '</a>';
    $lines[] = '<div style="' . $muted . 'margin:0 0 6px;">' . implode(' &nbsp;|&nbsp; ', $contact) . '</div>';

    $lines[] = '<div style="' . $muted . 'margin:0 0 6px;">Business queries: <a href="mailto:ops.tripgalileo@gmail.com" style="' . $link . '">ops.tripgalileo@gmail.com</a>'
        . ' &nbsp;|&nbsp; Support: <a href="mailto:support.tripgalileo@gmail.com" style="' . $link . '">support.tripgalileo@gmail.com</a></div>';
    if ($p['gst'] !== '') $lines[] = '<div style="' . $muted . 'margin:0;">GSTIN: ' . $h($p['gst']) . '</div>';

    return '<tr><td style="background:#F4F2FA;padding:20px 28px;border-top:1px solid #E4E1F0;border-radius:0 0 12px 12px;font-family:Arial,Helvetica,sans-serif;font-size:12.5px;line-height:1.6;">'
        . implode('', $lines)
        . '</td></tr>';
}

/** wraps an email's HTML in the TripGalileo business layout */
function tgMailBrand($html)
{
    $html = (string) $html;
    if (strpos($html, 'data-tg-mail') !== false) return $html;

    $open = '<table role="presentation" data-tg-mail="1" width="100%" cellpadding="0" cellspacing="0" border="0" style="background:#EEEDF3;padding:24px 10px;"><tr><td align="center">'
        . '<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="max-width:680px;background:#FFFFFF;border-radius:12px;border:1px solid #E4E1F0;">'
        . tgMailBrandHeader();
    $close = tgMailBrandFooter() . '</table>'
        . '<div style="font-family:Arial,Helvetica,sans-serif;font-size:11px;color:#9A97AA;padding:12px 0 0;">This email was sent by TripGalileo. Please reply to it, or write to us, if anything is unclear.</div>'
        . '</td></tr></table>';
    $cardOpen = '<tr><td style="padding:26px 28px;font-family:Arial,Helvetica,sans-serif;font-size:14px;line-height:1.6;color:#26233A;">';
    $cardClose = '</td></tr>';

    // a whole HTML document: keep its <head> (styles) and put the layout inside its <body>
    if (preg_match('/<body\b[^>]*>/i', $html, $m, PREG_OFFSET_CAPTURE)) {
        $start = $m[0][1] + strlen($m[0][0]);
        $end = strripos($html, '</body>');
        if ($end === false || $end < $start) $end = strlen($html);
        $inner = substr($html, $start, $end - $start);
        return substr($html, 0, $start) . $open . $cardOpen . $inner . $cardClose . $close . substr($html, $end);
    }

    return '<!DOCTYPE html><html><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width,initial-scale=1"></head>'
        . '<body style="margin:0;padding:0;background:#EEEDF3;">'
        . $open . $cardOpen . $html . $cardClose . $close
        . '</body></html>';
}

}
