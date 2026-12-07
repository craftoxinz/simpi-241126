<?php

namespace App\Services;

use App\Models\EquipmentUnit;
use BaconQrCode\Common\ErrorCorrectionLevel;
use BaconQrCode\Encoder\Encoder;
use BaconQrCode\Renderer\Color\Rgb;
use BaconQrCode\Renderer\Image\SvgImageBackEnd;
use BaconQrCode\Renderer\ImageRenderer;
use BaconQrCode\Renderer\RendererStyle\Fill;
use BaconQrCode\Renderer\RendererStyle\RendererStyle;
use BaconQrCode\Writer;

class UnitQrCodeService
{
    /** @var array<string, Writer> */
    protected array $writers = [];

    /**
     * Generate an inline SVG QR-Code encoding the unit's unique code (without XML prolog).
     */
    public function generateInlineSvg(string $unitCode, int $size = 240, int $margin = 2): string
    {
        $svg = $this->renderSvg($unitCode, $size, $margin);

        return trim(preg_replace('/^<\?xml[^>]*\?>\s*/', '', $svg) ?? $svg);
    }

    /**
     * Generate a standalone SVG document suitable for downloading or external label software.
     */
    public function generateDownloadSvg(string $unitCode, int $size = 512, int $margin = 2): string
    {
        return $this->renderSvg($unitCode, $size, $margin);
    }

    /**
     * Build a safe download filename for a unit's QR-Code SVG.
     */
    public function downloadFilename(EquipmentUnit $unit): string
    {
        $sanitizedCode = preg_replace('/[^A-Za-z0-9_-]+/', '-', $unit->unit_code) ?? 'unit';
        $sanitizedCode = trim($sanitizedCode, '-');

        return sprintf('qr-%s.svg', $sanitizedCode !== '' ? $sanitizedCode : $unit->id);
    }

    /**
     * Render a crisp high-contrast black-on-white SVG QR-Code using Medium error correction.
     */
    protected function renderSvg(string $unitCode, int $size, int $margin): string
    {
        return $this->writer($size, $margin)->writeString(
            content: $unitCode,
            encoding: Encoder::DEFAULT_BYTE_MODE_ENCODING,
            ecLevel: ErrorCorrectionLevel::M(),
        );
    }

    /**
     * Reuse a configured Writer per size and margin to avoid repeated renderer allocations in batch prints.
     */
    protected function writer(int $size, int $margin): Writer
    {
        $key = "{$size}:{$margin}";

        if (! isset($this->writers[$key])) {
            $renderer = new ImageRenderer(
                new RendererStyle(
                    size: $size,
                    margin: $margin,
                    fill: Fill::uniformColor(new Rgb(255, 255, 255), new Rgb(0, 0, 0)),
                ),
                new SvgImageBackEnd,
            );

            $this->writers[$key] = new Writer($renderer);
        }

        return $this->writers[$key];
    }
}
