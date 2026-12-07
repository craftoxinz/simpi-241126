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

    protected const int MAX_SOURCE_PIXELS = 36_000_000;

    /**
     * Optimize and persist an uploaded equipment photo on the public disk.
     *
     * @return array{path: string, original_name: string, file_size: int|null}
     */
    public function store(UploadedFile $file, int $equipmentId): array
    {
        $directory = "equipment-photos/{$equipmentId}";
        $originalName = mb_substr($file->getClientOriginalName(), 0, 255);
        $optimized = $this->encodeOptimizedWebp($file);

        if ($optimized !== null) {
            $path = sprintf('%s/%s.webp', $directory, Str::ulid()->toBase32());

            if (! Storage::disk('public')->put($path, $optimized)) {
                throw new \RuntimeException('Failed to store optimized equipment photo.');
            }

            return [
                'path' => $path,
                'original_name' => $originalName,
                'file_size' => strlen($optimized),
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
        ];
    }

    /**
     * Resize oversized images proportionally and encode them as compressed WebP.
     */
    protected function encodeOptimizedWebp(UploadedFile $file): ?string
    {
        if (! extension_loaded('gd') || ! function_exists('imagewebp')) {
            return null;
        }

        $realPath = $file->getRealPath();

        if (! is_string($realPath) || $realPath === '') {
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

        $width = imagesx($image);
        $height = imagesy($image);
        $wasResized = false;

        if (max($width, $height) > self::MAX_DIMENSION) {
            $scale = self::MAX_DIMENSION / max($width, $height);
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

            $image = $resized;
            $wasResized = true;
        }

        ob_start();
        $encoded = imagewebp($image, null, self::WEBP_QUALITY);
        $binary = ob_get_clean();

        if (! $encoded || ! is_string($binary) || $binary === '') {
            return null;
        }

        $originalSize = $file->getSize();

        if (
            $imageType === IMAGETYPE_WEBP
            && ! $wasResized
            && is_int($originalSize)
            && $originalSize > 0
            && strlen($binary) >= $originalSize
        ) {
            return null;
        }

        return $binary;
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
