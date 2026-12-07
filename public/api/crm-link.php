<?php
/**
 * The CRM's address and key for the website's PHP files, and the CRM page that keeps Hannah's
 * recordings and learning (crm/tg-hannah.php, installed by the deploy).
 *
 * Included by the other files in this folder; opening it in a browser does nothing.
 */
declare(strict_types=1);

if (!function_exists('tg_crm_key')) {
    // 1. the CRM_API_KEY environment variable, 2. crm-config.php in the folder above public_html
    function tg_crm_key(): string
    {
        $k = getenv('CRM_API_KEY');
        if ($k)
            return (string) $k;
        $file = dirname((string) ($_SERVER['DOCUMENT_ROOT'] ?? '')) . '/crm-config.php';
        if (is_file($file)) {
            $cfg = include $file;
            if (is_array($cfg) && !empty($cfg['api_key']))
                return (string) $cfg['api_key'];
        }
        return '';
    }

    function tg_crm_base(): string
    {
        return getenv('CRM_BASE_URL') ?: 'https://tripgalileo.com/crm/api/';
    }

    // https://tripgalileo.com/crm/api/ → https://tripgalileo.com/crm/tg-hannah.php
    function tg_crm_hannah_url(): string
    {
        $env = getenv('CRM_HANNAH_URL');
        if ($env)
            return (string) $env;
        $base = preg_replace('#/api(/|\.php)?(\?.*)?$#', '', tg_crm_base()) ?? '';
        return rtrim($base, '/') . '/tg-hannah.php';
    }

    // https://tripgalileo.com/crm/api/ → https://tripgalileo.com/crm/tg-app.php (the mobile app's CRM page)
    function tg_crm_app_url(): string
    {
        $env = getenv('CRM_APP_URL');
        if ($env)
            return (string) $env;
        $base = preg_replace('#/api(/|\.php)?(\?.*)?$#', '', tg_crm_base()) ?? '';
        return rtrim($base, '/') . '/tg-app.php';
    }

    /** a call to crm/tg-app.php → [http status, decoded JSON or null] */
    function tg_crm_app(string $action, array $body, int $timeout = 12): array
    {
        $key = tg_crm_key();
        if ($key === '')
            return [0, null];
        $ch = curl_init(tg_crm_app_url() . '?' . http_build_query(['a' => $action]));
        curl_setopt_array($ch, [
            CURLOPT_HTTPHEADER => ['X-CRM-API-Key: ' . $key, 'Accept: application/json', 'Content-Type: application/json'],
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_CONNECTTIMEOUT => 5,
            CURLOPT_TIMEOUT => $timeout,
            CURLOPT_POST => true,
            CURLOPT_POSTFIELDS => json_encode($body, JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES),
        ]);
        $res = curl_exec($ch);
        $code = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
        curl_close($ch);
        $json = is_string($res) ? json_decode($res, true) : null;
        return [$code, is_array($json) ? $json : null];
    }

    // api/chat-log.php marks the CRM as down for a while when it cannot be reached; the others
    // respect that too, so an outage never ties up the website's PHP workers
    function tg_crm_paused(int $seconds = 120): bool
    {
        $root = rtrim((string) ($_SERVER['DOCUMENT_ROOT'] ?? ''), '/');
        $outside = $root !== '' ? dirname($root) . '/.tripgalileo-chat-log/crm-down' : '';
        $f = $outside !== '' && is_dir(dirname($outside)) ? $outside : __DIR__ . '/.chat-log/crm-down';
        return is_file($f) && (int) @filemtime($f) > time() - $seconds;
    }

    // a call to crm/tg-hannah.php → [http status, decoded JSON or null]
    function tg_crm_hannah(string $action, string $method, string $body = '', string $type = 'application/json', array $query = [], int $timeout = 15): array
    {
        $key = tg_crm_key();
        if ($key === '')
            return [0, null];
        $ch = curl_init(tg_crm_hannah_url() . '?' . http_build_query(['a' => $action] + $query));
        $opt = [
            CURLOPT_HTTPHEADER => ['X-CRM-API-Key: ' . $key, 'Accept: application/json', 'Content-Type: ' . $type],
            CURLOPT_RETURNTRANSFER => true,
            CURLOPT_CONNECTTIMEOUT => 5,
            CURLOPT_TIMEOUT => $timeout,
        ];
        if ($method === 'POST') {
            $opt[CURLOPT_POST] = true;
            $opt[CURLOPT_POSTFIELDS] = $body;
        }
        curl_setopt_array($ch, $opt);
        $res = curl_exec($ch);
        $code = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
        curl_close($ch);
        $json = is_string($res) ? json_decode($res, true) : null;
        return [$code, is_array($json) ? $json : null];
    }
}
