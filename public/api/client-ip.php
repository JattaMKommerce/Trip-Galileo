<?php
/**
 * The visitor's real IP address, for per-visitor rate limits.
 *
 * Behind Cloudflare every request arrives from a Cloudflare address, so the visitor's own address
 * is in the CF-Connecting-IP header. That header is only trusted when the request really comes
 * from Cloudflare's published ranges (https://www.cloudflare.com/ips/); otherwise anyone could set
 * it to get around the limits. Without Cloudflare this is simply REMOTE_ADDR.
 *
 * Included by the other files in this folder; opening it in a browser does nothing.
 */
declare(strict_types=1);

if (!function_exists('tg_client_ip')) {
    function tg_client_ip(): string
    {
        $remote = (string) ($_SERVER['REMOTE_ADDR'] ?? '');
        $cf = trim((string) ($_SERVER['HTTP_CF_CONNECTING_IP'] ?? ''));
        if ($cf !== '' && filter_var($cf, FILTER_VALIDATE_IP) && tg_ip_in_ranges($remote, TG_CLOUDFLARE_RANGES))
            return $cf;
        return $remote !== '' ? $remote : 'unknown';
    }

    function tg_ip_in_ranges(string $ip, array $ranges): bool
    {
        $bin = @inet_pton($ip);
        if ($bin === false)
            return false;
        foreach ($ranges as $range) {
            [$net, $bits] = explode('/', $range);
            $netBin = @inet_pton($net);
            if ($netBin === false || strlen($netBin) !== strlen($bin))
                continue;
            $bits = (int) $bits;
            $bytes = intdiv($bits, 8);
            if (substr($bin, 0, $bytes) !== substr($netBin, 0, $bytes))
                continue;
            $rest = $bits % 8;
            if ($rest === 0)
                return true;
            $mask = chr((0xFF << (8 - $rest)) & 0xFF);
            if ((substr($bin, $bytes, 1) & $mask) === (substr($netBin, $bytes, 1) & $mask))
                return true;
        }
        return false;
    }

    define('TG_CLOUDFLARE_RANGES', [
        '173.245.48.0/20', '103.21.244.0/22', '103.22.200.0/22', '103.31.4.0/22', '141.101.64.0/18',
        '108.162.192.0/18', '190.93.240.0/20', '188.114.96.0/20', '197.234.240.0/22', '198.41.128.0/17',
        '162.158.0.0/15', '104.16.0.0/13', '104.24.0.0/14', '172.64.0.0/13', '131.0.72.0/22',
        '2400:cb00::/32', '2606:4700::/32', '2803:f800::/32', '2405:b500::/32', '2405:8100::/32',
        '2a06:98c0::/29', '2c0f:f248::/32',
    ]);
}
