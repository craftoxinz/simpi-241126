<?php

namespace App\Services;

use GdImage;
use Illuminate\Http\UploadedFile;
use Illuminate\Support\Facades\Storage;
use Illuminate\Support\Str;

class EquipmentPhotoStorageService
{
    public const int MAX_DIMENSION = 1600;

    public const int WEBP_QUALITY = 82;

    public const int PLACEHOLDER_MAX_DIMENSION = 32;

    public const int PLACEHOLDER_WEBP_QUALITY = 40;

    protected const int MAX_SOURCE_PIXELS = 36_000_000;

    /**
     * Optimize and persist an uploaded equipment photo on the public disk.
     *
     * @return array{path: string, original_name: string, file_size: int|null, placeholder_data_url: string|null}
     */
    public function store(UploadedFile $file, int $equipmentId): array
    {
        $directory = "equipment-photos/{$equipmentId}";
        $originalName = mb_substr($file->getClientOriginalName(), 0, 255);
        $processed = $this->processUploadedImage($file);

        if ($processed['binary'] !== null) {
            $path = sprintf('%s/%s.webp', $directory, Str::ulid()->toBase32());

            if (! Storage::disk('public')->put($path, $processed['binary'])) {
                throw new \RuntimeException('Failed to store optimized equipment photo.');
            }

            return [
                'path' => $path,
                'original_name' => $originalName,
                'file_size' => strlen($processed['binary']),
                'placeholder_data_url' => $processed['placeholder_data_url'],
            ];
        }

        $path = $file->store($directory, 'public');

        if (! is_string($path)) {
            throw new \RuntimeException('Failed to store uploaded equipment photo.');
        }

        $size = $file->getSize();

        return [
            'path' => $path,
            'original_name' => $originalName,
            'file_size' => is_int($size) && $size > 0 ? $size : null,
            'placeholder_data_url' => $processed['placeholder_data_url'],
        ];
    }

    /**
     * Generate a tiny WebP base64 placeholder data URL for an already-stored public disk image.
     */
    public function generatePlaceholderForStoredPath(string $path): ?string
    {
        if (! Storage::disk('public')->exists($path)) {
            return null;
        }

        $absolutePath = Storage::disk('public')->path($path);
        $decoded = $this->decodeNormalizedImage($absolutePath);

        if ($decoded === null) {
            return null;
        }

        return $this->encodePlaceholderDataUrl($decoded['image']);
    }

    /**
     * Resize oversized images proportionally, encode compressed WebP, and create an LQIP data URL.
     *
     * @return array{binary: string|null, placeholder_data_url: string|null}
     */
    protected function processUploadedImage(UploadedFile $file): array
    {
        $realPath = $file->getRealPath();

        if (! is_string($realPath) || $realPath === '') {
            return ['binary' => null, 'placeholder_data_url' => null];
        }

        $decoded = $this->decodeNormalizedImage($realPath);

        if ($decoded === null) {
            return ['binary' => null, 'placeholder_data_url' => null];
        }

        $image = $decoded['image'];
        $imageType = $decoded['type'];
        $placeholderDataUrl = $this->encodePlaceholderDataUrl($image);

        $width = imagesx($image);
        $height = imagesy($image);
        $wasResized = false;

        if (max($width, $height) > self::MAX_DIMENSION) {
            $resized = $this->resizeImage($image, self::MAX_DIMENSION);

            if (! $resized instanceof GdImage) {
                return ['binary' => null, 'placeholder_data_url' => $placeholderDataUrl];
            }

            $image = $resized;
            $wasResized = true;
        }

        ob_start();
        $encoded = imagewebp($image, null, self::WEBP_QUALITY);
        $binary = ob_get_clean();

        if (! $encoded || ! is_string($binary) || $binary === '') {
            return ['binary' => null, 'placeholder_data_url' => $placeholderDataUrl];
        }

        $originalSize = $file->getSize();

        if (
            $imageType === IMAGETYPE_WEBP
            && ! $wasResized
            && is_int($originalSize)
            && $originalSize > 0
            && strlen($binary) >= $originalSize
        ) {
            return ['binary' => null, 'placeholder_data_url' => $placeholderDataUrl];
        }

        return [
            'binary' => $binary,
            'placeholder_data_url' => $placeholderDataUrl,
        ];
    }

    /**
     * Decode an image file on disk into an EXIF-oriented, true-color GD resource.
     *
     * @return array{image: GdImage, type: int}|null
     */
    protected function decodeNormalizedImage(string $realPath): ?array
    {
        if (! extension_loaded('gd') || ! function_exists('imagewebp')) {
            return null;
        }

        $imageInfo = @getimagesize($realPath);

        if (! is_array($imageInfo)) {
            return null;
        }

        $sourceWidth = (int) $imageInfo[0];
        $sourceHeight = (int) $imageInfo[1];
        $imageType = (int) $imageInfo[2];

        if ($sourceWidth <= 0 || $sourceHeight <= 0 || ($sourceWidth * $sourceHeight) > self::MAX_SOURCE_PIXELS) {
            return null;
        }

        $image = $this->createImageResource($realPath, $imageType);

        if (! $image instanceof GdImage) {
            return null;
        }

        if ($imageType === IMAGETYPE_JPEG) {
            $image = $this->applyExifOrientation($image, $realPath);
        }

        if (! imageistruecolor($image)) {
            imagepalettetotruecolor($image);
        }

        imagealphablending($image, true);
        imagesavealpha($image, true);

        return [
            'image' => $image,
            'type' => $imageType,
        ];
    }

    /**
     * Resize a GD image proportionally so its longest side fits within $maxDimension.
     */
    protected function resizeImage(GdImage $image, int $maxDimension): ?GdImage
    {
        $width = imagesx($image);
        $height = imagesy($image);
        $longestSide = max($width, $height);

        $scale = min(1.0, $maxDimension / $longestSide);
        $targetWidth = max(1, (int) round($width * $scale));
        $targetHeight = max(1, (int) round($height * $scale));

        $resized = imagecreatetruecolor($targetWidth, $targetHeight);

        if (! $resized instanceof GdImage) {
            return null;
        }

        imagealphablending($resized, false);
        imagesavealpha($resized, true);

        $transparent = imagecolorallocatealpha($resized, 0, 0, 0, 127);

        if ($transparent !== false) {
            imagefilledrectangle($resized, 0, 0, $targetWidth, $targetHeight, $transparent);
        }

        if (! imagecopyresampled($resized, $image, 0, 0, 0, 0, $targetWidth, $targetHeight, $width, $height)) {
            return null;
        }

        return $resized;
    }

    /**
     * Encode a tiny WebP base64 data URL suitable for progressive blur-up placeholders.
     */
    protected function encodePlaceholderDataUrl(GdImage $image): ?string
    {
        $tiny = $this->resizeImage($image, self::PLACEHOLDER_MAX_DIMENSION);

        if (! $tiny instanceof GdImage) {
            return null;
        }

        ob_start();
        $encoded = imagewebp($tiny, null, self::PLACEHOLDER_WEBP_QUALITY);
        $binary = ob_get_clean();

        if (! $encoded || ! is_string($binary) || $binary === '') {
            return null;
        }

        return 'data:image/webp;base64,'.base64_encode($binary);
    }

    /**
     * Decode an uploaded image file into a GD image resource.
     */
    protected function createImageResource(string $path, int $imageType): ?GdImage
    {
        $resource = match ($imageType) {
            IMAGETYPE_JPEG => function_exists('imagecreatefromjpeg') ? @imagecreatefromjpeg($path) : false,
            IMAGETYPE_PNG => function_exists('imagecreatefrompng') ? @imagecreatefrompng($path) : false,
            IMAGETYPE_WEBP => function_exists('imagecreatefromwebp') ? @imagecreatefromwebp($path) : false,
            default => false,
        };

        return $resource instanceof GdImage ? $resource : null;
    }

    /**
     * Normalize JPEG pixel orientation using EXIF metadata before re-encoding.
     */
    protected function applyExifOrientation(GdImage $image, string $path): GdImage
    {
        if (! function_exists('exif_read_data')) {
            return $image;
        }

        $exif = @exif_read_data($path);

        if (! is_array($exif) || ! isset($exif['Orientation'])) {
            return $image;
        }

        $orientation = (int) $exif['Orientation'];

        $rotated = match ($orientation) {
            3 => imagerotate($image, 180, 0),
            5, 6 => imagerotate($image, -90, 0),
            7, 8 => imagerotate($image, 90, 0),
            default => $image,
        };

        if ($rotated instanceof GdImage) {
            $image = $rotated;
        }

        if (in_array($orientation, [2, 5, 7], true)) {
            imageflip($image, IMG_FLIP_HORIZONTAL);
        } elseif ($orientation === 4) {
            imageflip($image, IMG_FLIP_VERTICAL);
        }

        return $image;
    }
}
