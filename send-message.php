<?php
// send-message.php
// Receives the Contact and Prayer Request forms and emails them to the church.

// ---------- Settings: change these if needed ----------
$TO = 'Pharezb1@gmail.com';        // where messages are delivered
$FROM = 'website@sotglobalministry.com';      // an email address on your own domain
$SITE = 'Sound of the Trumpet Global Ministry';
// -------------------------------------------------------

header('Content-Type: application/json; charset=utf-8');

function reply($ok, $message, $code = 200)
{
    http_response_code($code);
    echo json_encode(['ok' => $ok, 'message' => $message]);
    exit;
}

// Cut text to a maximum number of characters (works without the mbstring extension).
function cut($value, $max)
{
    return preg_match('/^.{0,' . (int) $max . '}/su', $value, $m) ? $m[0] : '';
}

// One-line text: remove line breaks (stops email header tricks) and limit length.
function one_line($value, $max)
{
    $value = preg_replace('/[\r\n\t]+/', ' ', (string) $value);
    $value = trim($value);
    return cut($value, $max);
}

// Multi-line text: keep line breaks, remove odd control characters, limit length.
function multi_line($value, $max)
{
    $value = preg_replace('/[^\P{C}\n]+/u', '', str_replace("\r\n", "\n", (string) $value));
    return cut(trim($value), $max);
}

if ($_SERVER['REQUEST_METHOD'] !== 'POST') {
    reply(false, 'Invalid request.', 405);
}

// Spam trap: real visitors never fill this hidden field, and never submit within 3 seconds.
$trap = trim($_POST['_gotcha'] ?? '');
$elapsed = (int) ($_POST['elapsed'] ?? 0);
if ($trap !== '' || $elapsed < 3000) {
    reply(true, 'Thank you.');   // pretend it worked, send nothing
}

$type = ($_POST['type'] ?? 'contact') === 'prayer' ? 'prayer' : 'contact';

if ($type === 'prayer') {
    $name = one_line($_POST['prayer-name'] ?? '', 100);
    $text = multi_line($_POST['prayer-request'] ?? '', 5000);
    $subject = '';
} else {
    $name = one_line($_POST['name'] ?? '', 100);
    $text = multi_line($_POST['message'] ?? '', 5000);
    $subject = one_line($_POST['subject'] ?? '', 150);
}
$email = one_line($_POST['_replyto'] ?? '', 150);
$phone = one_line($_POST['phone'] ?? '', 40);

if ($name === '' || strlen($text) < 3 || ($type === 'contact' && $subject === '')) {
    reply(false, 'Please fill in all the required fields.', 422);
}
if (!filter_var($email, FILTER_VALIDATE_EMAIL)) {
    reply(false, 'Please enter a valid email address.', 422);
}

// Limit: 5 messages per hour from the same visitor.
$ip = $_SERVER['REMOTE_ADDR'] ?? 'unknown';
$file = sys_get_temp_dir() . '/sot_rate_' . md5($ip);
$now = time();
$times = [];
if (is_file($file)) {
    foreach (explode(',', (string) file_get_contents($file)) as $t) {
        if ((int) $t > $now - 3600) {
            $times[] = (int) $t;
        }
    }
}
if (count($times) >= 5) {
    reply(false, 'You have sent several messages recently. Please try again later.', 429);
}
$times[] = $now;
@file_put_contents($file, implode(',', $times), LOCK_EX);

// Build the email
if ($type === 'prayer') {
    $mailSubject = 'New Prayer Request from ' . $name;
    $body = "PRAYER REQUEST\n\n";
    $body .= "Name: $name\nEmail: $email\nPhone: " . ($phone !== '' ? $phone : '(not given)') . "\n";
    $body .= 'Keep confidential: ' . (isset($_POST['confidential']) ? 'YES' : 'No') . "\n";
    $body .= 'Wants updates: ' . (isset($_POST['updates']) ? 'Yes' : 'No') . "\n\n";
    $body .= "Request:\n$text\n";
} else {
    $mailSubject = 'Website message: ' . $subject;
    $body = "CONTACT FORM MESSAGE\n\n";
    $body .= "Name: $name\nEmail: $email\nPhone: " . ($phone !== '' ? $phone : '(not given)') . "\n";
    $body .= "Subject: $subject\n\nMessage:\n$text\n";
}
$body .= "\n--\nSent from the $SITE website. Reply to this email to answer the sender.\n";

$safeName = str_replace(['"', '<', '>', ','], '', $name);
$headers = "From: $SITE <$FROM>\r\n";
$headers .= "Reply-To: $safeName <$email>\r\n";
$headers .= "MIME-Version: 1.0\r\n";
$headers .= "Content-Type: text/plain; charset=UTF-8\r\n";
$headers .= 'X-Mailer: PHP/' . phpversion();

$encodedSubject = '=?UTF-8?B?' . base64_encode($mailSubject) . '?=';

if (mail($TO, $encodedSubject, $body, $headers, '-f' . $FROM)) {
    reply(true, $type === 'prayer'
        ? 'Thank you. Your prayer request has been received, and our prayer team will pray with you.'
        : 'Thank you! Your message has been sent.');
}

error_log('send-message.php: mail() failed for a ' . $type . ' form');
reply(false, 'Sorry, your message could not be sent. Please try again or call us.', 500);