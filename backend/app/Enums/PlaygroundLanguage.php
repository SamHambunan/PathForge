<?php

namespace App\Enums;

enum PlaygroundLanguage: string
{
    case JavaScript = 'javascript';
    case Python = 'python';

    /**
     * @return array<int, string>
     */
    public static function values(): array
    {
        return array_map(static fn (self $language): string => $language->value, self::cases());
    }

    public function label(): string
    {
        return match ($this) {
            self::JavaScript => 'JavaScript',
            self::Python => 'Python',
        };
    }
}
