<?php
// give-api.php
// Online giving to the church Till by M-Pesa STK Push (tithes and offerings).
//   GET  ?action=available            -> tells the giving page whether to show the form
//   POST action=push                  -> sends the M-Pesa PIN prompt to the giver's phone
//   POST ?action=callback&key=...     -> Safaricom reports the result here
//   GET  ?action=status&id=...        -> the giving page asks how the payment went
// Secrets live in ../mpesa-config.php (above public_html, never in GitHub).

date_default_timezone_set('Africa/Nairobi');   // times in logs and emails
header('Content-Type: application/json; charset=utf-8');
header('Cache-Control: no-store');

$configFile = __DIR__ . '/../mpesa-config.php';
$cfg = is_file($configFile) ? include $configFile : null;
if (!is_array($cfg)) {
    $cfg = null;
}

function out($data, $code = 200)
{
    http_response_code($code);
    echo json_encode($data);
    exit;
}

function fail($message, $code = 400)
{
    out(['ok' => false, 'message' => $message], $code);
}

function cfg($key, $default = null)
{
    global $cfg;
    return ($cfg && array_key_exists($key, $cfg)) ? $cfg[$key] : $default;
}

function data_dir()
{
    $dir = cfg('data_dir', __DIR__ . '/../mpesa-data');
    foreach ([$dir, "$dir/pending", "$dir/rate"] as $d) {
        if (!is_dir($d)) {
            @mkdir($d, 0700, true);
        }
    }
    return $dir;
}

function one_line($value, $max)
{
    $value = trim(preg_replace('/[\r\n\t]+/', ' ', (string) $value));
    return preg_match('/^.{0,' . (int) $max . '}/su', $value, $m) ? $m[0] : '';
}

function normalize_phone($p)
{
    $p = ltrim(preg_replace('/[\s\-\(\)]/', '', (string) $p), '+');
    if (preg_match('/^0([71]\d{8})$/', $p, $m)) {
        return '254' . $m[1];
    }
    if (preg_match('/^([71]\d{8})$/', $p, $m)) {
        return '254' . $m[1];
    }
    if (preg_match('/^254([71]\d{8})$/', $p, $m)) {
        return '254' . $m[1];
    }
    return null;
}

// Allow at most $limit actions per $window seconds for this key.
function rate_ok($key, $limit, $window)
{
    $file = data_dir() . '/rate/' . md5($key);
    $now = time();
    $times = [];
    if (is_file($file)) {
        foreach (explode(',', (string) file_get_contents($file)) as $t) {
            if ((int) $t > $now - $window) {
                $times[] = (int) $t;
            }
        }
    }
    if (count($times) >= $limit) {
        return false;
    }
    $times[] = $now;
    @file_put_contents($file, implode(',', $times), LOCK_EX);
    return true;
}

function http_json($method, $url, $headers, $body = null)
{
    $ch = curl_init($url);
    curl_setopt_array($ch, [
        CURLOPT_RETURNTRANSFER => true,
        CURLOPT_TIMEOUT => 30,
        CURLOPT_CUSTOMREQUEST => $method,
        CURLOPT_HTTPHEADER => $headers,
    ]);
    if ($body !== null) {
        curl_setopt($ch, CURLOPT_POSTFIELDS, $body);
    }
    $raw = curl_exec($ch);
    $code = (int) curl_getinfo($ch, CURLINFO_HTTP_CODE);
    return [$code, json_decode((string) $raw, true), (string) $raw];
}

function api_base()
{
    $custom = cfg('api_base');
    if ($custom) {
        return rtrim($custom, '/');
    }
    return cfg('environment') === 'production' ? 'https://api.safaricom.co.ke' : 'https://sandbox.safaricom.co.ke';
}

function get_token()
{
    $cache = data_dir() . '/token.json';
    if (is_file($cache)) {
        $c = json_decode((string) file_get_contents($cache), true);
        if (is_array($c) && !empty($c['token']) && $c['expires'] > time() + 60) {
            return $c['token'];
        }
    }
    $auth = base64_encode(cfg('consumer_key') . ':' . cfg('consumer_secret'));
    list($code, $json, $raw) = http_json('GET', api_base() . '/oauth/v1/generate?grant_type=client_credentials', ['Authorization: Basic ' . $auth]);
    if ($code !== 200 || empty($json['access_token'])) {
        error_log('give-api.php: token request failed (' . $code . '): ' . $raw);
        return null;
    }
    @file_put_contents($cache, json_encode(['token' => $json['access_token'], 'expires' => time() + (int) ($json['expires_in'] ?? 3000)]), LOCK_EX);
    return $json['access_token'];
}

function notify_church($subject, $body)
{
    $to = cfg('notify_email');
    $from = cfg('from_email');
    if (!$to || !$from) {
        return;
    }
    $headers = "From: Church Website <$from>\r\nContent-Type: text/plain; charset=UTF-8\r\n";
    @mail($to, '=?UTF-8?B?' . base64_encode($subject) . '?=', $body, $headers, '-f' . $from);
}

function pending_file($id)
{
    if (!preg_match('/^[A-Za-z0-9_\-]{5,80}$/', (string) $id)) {
        return null;
    }
    return data_dir() . '/pending/' . $id . '.json';
}

$action = $_GET['action'] ?? ($_POST['action'] ?? '');

// ---------- Is online giving switched on? ----------
if ($action === 'available') {
    out(['ok' => true, 'available' => (bool) (cfg('enabled') === true)]);
}

// ---------- The giver asks for a PIN prompt ----------
if ($action === 'push') {
    if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
        fail('Invalid request.', 405);
    }
    if (!$cfg || cfg('enabled') !== true) {
        fail('Online giving is not available right now. Please use the Till Number below.', 503);
    }

    // Spam trap: hidden field must be empty, and the form must have been open for 3+ seconds.
    if (trim($_POST['_gotcha'] ?? '') !== '' || (int) ($_POST['elapsed'] ?? 0) < 3000) {
        out(['ok' => true, 'message' => 'Please check your phone.', 'id' => 'ignored']);
    }

    $purposes = ['Tithe', 'Offering', 'Thanksgiving', 'Other'];
    $purpose = in_array($_POST['purpose'] ?? '', $purposes, true) ? $_POST['purpose'] : 'Other';
    $name = one_line($_POST['name'] ?? '', 60);

    $amountRaw = trim((string) ($_POST['amount'] ?? ''));
    if (!ctype_digit($amountRaw)) {
        fail('Please enter the amount as a whole number, for example 500.', 422);
    }
    $amount = (int) $amountRaw;
    $min = (int) cfg('min_amount', 10);
    $max = (int) cfg('max_amount', 100000);
    if ($amount < $min || $amount > $max) {
        fail('Please enter an amount between KES ' . number_format($min) . ' and KES ' . number_format($max) . '.', 422);
    }

    $phone = normalize_phone($_POST['phone'] ?? '');
    if (!$phone) {
        fail('Please enter a valid Safaricom number, for example 0712 345 678.', 422);
    }

    $ip = $_SERVER['REMOTE_ADDR'] ?? 'unknown';
    if (!rate_ok('ip-' . $ip, 5, 600) || !rate_ok('phone-' . $phone, 3, 3600)) {
        fail('Too many attempts. Please wait a few minutes and try again.', 429);
    }

    $token = get_token();
    if (!$token) {
        fail('Sorry, we could not start the payment. Please try again, or use the Till Number below.', 502);
    }

    $tz = new DateTimeZone('Africa/Nairobi');
    $timestamp = (new DateTime('now', $tz))->format('YmdHis');
    $shortcode = (string) cfg('shortcode');
    $payload = [
        'BusinessShortCode' => $shortcode,
        'Password' => base64_encode($shortcode . cfg('passkey') . $timestamp),
        'Timestamp' => $timestamp,
        'TransactionType' => cfg('transaction_type', 'CustomerBuyGoodsOnline'),
        'Amount' => $amount,
        'PartyA' => $phone,
        'PartyB' => (string) cfg('till'),
        'PhoneNumber' => $phone,
        'CallBackURL' => rtrim(cfg('site_url'), '/') . '/give-api.php?action=callback&key=' . urlencode(cfg('callback_key')),
        'AccountReference' => $purpose,
        'TransactionDesc' => 'Tithes and Offerings',
    ];

    list($code, $json, $raw) = http_json(
        'POST',
        api_base() . '/mpesa/stkpush/v1/processrequest',
        ['Authorization: Bearer ' . $token, 'Content-Type: application/json'],
        json_encode($payload)
    );

    if (!is_array($json) || ($json['ResponseCode'] ?? '') !== '0' || empty($json['CheckoutRequestID'])) {
        error_log('give-api.php: STK push rejected (' . $code . '): ' . $raw);
        fail('Sorry, we could not send the M-Pesa prompt. Please check the number and try again, or use the Till Number below.', 502);
    }

    $id = $json['CheckoutRequestID'];
    $file = pending_file($id);
    if ($file) {
        @file_put_contents($file, json_encode([
            'id' => $id,
            'status' => 'pending',
            'created' => time(),
            'amount' => $amount,
            'purpose' => $purpose,
            'name' => $name,
            'phone' => $phone,
        ]), LOCK_EX);
    }

    // Tidy up records older than 30 days
    foreach ((array) glob(data_dir() . '/pending/*.json') as $f) {
        if (filemtime($f) < time() - 30 * 86400) {
            @unlink($f);
        }
    }

    out(['ok' => true, 'id' => $id, 'message' => 'Check your phone and enter your M-Pesa PIN to complete your transaction.']);
}

// ---------- Safaricom reports the result ----------
if ($action === 'callback') {
    if (!$cfg || !hash_equals((string) cfg('callback_key'), (string) ($_GET['key'] ?? ''))) {
        out(['ResultCode' => 1, 'ResultDesc' => 'Not allowed'], 403);
    }
    $data = json_decode((string) file_get_contents('php://input'), true);
    $cb = $data['Body']['stkCallback'] ?? null;
    $file = $cb ? pending_file($cb['CheckoutRequestID'] ?? '') : null;
    if (!$cb || !$file || !is_file($file)) {
        out(['ResultCode' => 0, 'ResultDesc' => 'Accepted']);   // not one of ours: ignore
    }
    $rec = json_decode((string) file_get_contents($file), true);
    if (!is_array($rec) || ($rec['status'] ?? '') !== 'pending') {
        out(['ResultCode' => 0, 'ResultDesc' => 'Accepted']);   // already handled
    }

    $resultCode = (int) ($cb['ResultCode'] ?? -1);
    $rec['resultCode'] = $resultCode;
    $rec['resultDesc'] = (string) ($cb['ResultDesc'] ?? '');
    $rec['finished'] = time();
    $meta = [];
    foreach (($cb['CallbackMetadata']['Item'] ?? []) as $item) {
        if (isset($item['Name'])) {
            $meta[$item['Name']] = $item['Value'] ?? null;
        }
    }

    if ($resultCode === 0) {
        $rec['status'] = 'success';
        $rec['receipt'] = (string) ($meta['MpesaReceiptNumber'] ?? '');
        if (isset($meta['Amount'])) {
            $rec['amount'] = $meta['Amount'];
        }
    } else {
        $rec['status'] = 'failed';
    }
    @file_put_contents($file, json_encode($rec), LOCK_EX);

    $line = json_encode([
        'time' => date('Y-m-d H:i:s'),
        'status' => $rec['status'],
        'amount' => $rec['amount'],
        'purpose' => $rec['purpose'],
        'name' => $rec['name'],
        'phone' => $rec['phone'],
        'receipt' => $rec['receipt'] ?? '',
        'code' => $resultCode,
        'desc' => $rec['resultDesc'],
        'id' => $rec['id'],
    ]);
    @file_put_contents(data_dir() . '/transactions.log', $line . "\n", FILE_APPEND | LOCK_EX);

    if ($rec['status'] === 'success') {
        notify_church(
            'Online giving received: KES ' . $rec['amount'] . ' (' . $rec['purpose'] . ')',
            "An online transaction was received through the website.\n\n" .
            'Amount: KES ' . $rec['amount'] . "\n" .
            'Giving for: ' . $rec['purpose'] . "\n" .
            'Name given: ' . ($rec['name'] !== '' ? $rec['name'] : '(none)') . "\n" .
            'Phone: ' . $rec['phone'] . "\n" .
            'M-Pesa receipt: ' . $rec['receipt'] . "\n" .
            'Time: ' . date('Y-m-d H:i:s') . "\n"
        );
    }
    out(['ResultCode' => 0, 'ResultDesc' => 'Accepted']);
}

// ---------- The giving page checks how it went ----------
if ($action === 'status') {
    $file = pending_file($_GET['id'] ?? '');
    if (!$file || !is_file($file)) {
        out(['ok' => true, 'status' => 'unknown']);
    }
    $rec = json_decode((string) file_get_contents($file), true);
    $status = $rec['status'] ?? 'unknown';
    $resp = ['ok' => true, 'status' => $status];
    if ($status === 'success') {
        $resp['amount'] = $rec['amount'];
        $resp['receipt'] = $rec['receipt'] ?? '';
    } elseif ($status === 'failed') {
        $messages = [
            1 => 'The M-Pesa balance was not enough for this amount.',
            1032 => 'The request was cancelled on your phone.',
            1037 => 'The request timed out before a PIN was entered.',
            2001 => 'The M-Pesa PIN entered was not correct.',
        ];
        $resp['message'] = $messages[$rec['resultCode'] ?? 0] ?? 'The payment was not completed.';
    }
    out($resp);
}

fail('Invalid request.', 400);