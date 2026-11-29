<?php
declare(strict_types=1);

header("Content-Type: application/json; charset=utf-8");

const MAX_BYTES = 2 * 1024 * 1024;

// Messages servis dans la langue du navigateur (Accept-Language), français
// par défaut pour les en-têtes absents ou sans préférence lisible.
const MESSAGES = [
    "fr" => [
        "missing" => "Fichier manquant.",
        "refused" => "Envoi refusé.",
        "tooBig" => "Fichier trop volumineux : 2 Mio maximum.",
        "empty" => "Fichier vide.",
        "formats" => "Formats acceptés : PNG, SVG, JPEG, GIF.",
        "unreadable" => "Fichier illisible.",
        "mismatch" => "Le contenu du fichier ne correspond pas à son extension.",
        "invalidSvg" => "Le fichier SVG est invalide.",
        "encrypt" => "Chiffrement impossible.",
        "directory" => "Dossier upload inaccessible.",
        "save" => "Enregistrement impossible.",
    ],
    "en" => [
        "missing" => "Missing file.",
        "refused" => "Upload refused.",
        "tooBig" => "File too large: 2 MiB maximum.",
        "empty" => "Empty file.",
        "formats" => "Accepted formats: PNG, SVG, JPEG, GIF.",
        "unreadable" => "Unreadable file.",
        "mismatch" => "The file content does not match its extension.",
        "invalidSvg" => "Invalid SVG file.",
        "encrypt" => "Encryption failed.",
        "directory" => "upload/ folder unavailable.",
        "save" => "Could not save the file.",
    ],
];

function langueServeur(): string
{
    $demandee = strtolower((string) ($_GET["lang"] ?? ""));
    if ($demandee === "fr" || $demandee === "en") {
        return $demandee;
    }
    $accept = (string) ($_SERVER["HTTP_ACCEPT_LANGUAGE"] ?? "");
    return preg_match("/^\s*en\b/i", $accept) === 1 ? "en" : "fr";
}

$lang = langueServeur();

function fail(int $status, string $message): void
{
    http_response_code($status);
    echo json_encode(["error" => $message], JSON_UNESCAPED_UNICODE);
    exit;
}

if ($_SERVER["REQUEST_METHOD"] !== "POST" || !isset($_FILES["logo"])) {
    fail(400, MESSAGES[$lang]["missing"]);
}

$file = $_FILES["logo"];
if (!is_array($file) || ($file["error"] ?? UPLOAD_ERR_NO_FILE) !== UPLOAD_ERR_OK) {
    fail(400, MESSAGES[$lang]["refused"]);
}

$size = (int) ($file["size"] ?? 0);
if ($size > MAX_BYTES) {
    fail(413, MESSAGES[$lang]["tooBig"]);
}
if ($size === 0) {
    fail(400, MESSAGES[$lang]["empty"]);
}

$original = basename(str_replace("\0", "", (string) $file["name"]));
if (preg_match("/\\.(png|jpe?g|gif|svg)$/i", $original) !== 1) {
    fail(415, MESSAGES[$lang]["formats"]);
}

$ext = strtolower(pathinfo($original, PATHINFO_EXTENSION));
if ($ext === "jpeg") {
    $ext = "jpg";
}

$tmp = (string) $file["tmp_name"];
if (!is_uploaded_file($tmp)) {
    fail(400, MESSAGES[$lang]["refused"]);
}
$plain = file_get_contents($tmp);
if (!is_string($plain)) {
    fail(400, MESSAGES[$lang]["unreadable"]);
}
if (strlen($plain) > MAX_BYTES) {
    fail(413, MESSAGES[$lang]["tooBig"]);
}

$expected = [
    "png" => IMAGETYPE_PNG,
    "jpg" => IMAGETYPE_JPEG,
    "gif" => IMAGETYPE_GIF,
];
if (isset($expected[$ext])) {
    $info = @getimagesize($tmp);
    if (!is_array($info) || ($info[2] ?? null) !== $expected[$ext]) {
        fail(415, MESSAGES[$lang]["mismatch"]);
    }
} elseif (stripos($plain, "<svg") === false) {
    fail(415, MESSAGES[$lang]["invalidSvg"]);
}

$key = random_bytes(32);
$iv = random_bytes(12);
$tag = "";
$cipher = openssl_encrypt($plain, "aes-256-gcm", $key, OPENSSL_RAW_DATA, $iv, $tag);
if (!is_string($cipher) || strlen($tag) !== 16) {
    fail(500, MESSAGES[$lang]["encrypt"]);
}

$directory = __DIR__ . "/upload";
if (!is_dir($directory) && !mkdir($directory, 0755, true)) {
    fail(500, MESSAGES[$lang]["directory"]);
}

$name = bin2hex(random_bytes(16)) . "." . $ext;
if (file_put_contents($directory . "/" . $name, $iv . $tag . $cipher) === false) {
    fail(500, MESSAGES[$lang]["save"]);
}

echo json_encode(
    ["path" => "logo.php?f=" . $name . "&k=" . bin2hex($key)],
    JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES
);
