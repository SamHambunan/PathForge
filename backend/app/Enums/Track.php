<?php

namespace App\Enums;

enum Track: string
{
    case WebDevelopment = 'web_development';
    case MobileDevelopment = 'mobile_development';
    case Backend = 'backend';
    case Databases = 'databases';
    case SoftwareArchitecture = 'software_architecture';
    case Cybersecurity = 'cybersecurity';
    case DevopsCloud = 'devops_cloud';
    case SystemsProgramming = 'systems_programming';
    case SoftwareTestingQa = 'software_testing_qa';

    /**
     * @return array<int, string>
     */
    public static function values(): array
    {
        return array_map(static fn (self $track): string => $track->value, self::cases());
    }

    public function label(): string
    {
        return match ($this) {
            self::WebDevelopment => 'Web Development',
            self::MobileDevelopment => 'Mobile Development',
            self::Backend => 'Backend',
            self::Databases => 'Databases',
            self::SoftwareArchitecture => 'Software Architecture',
            self::Cybersecurity => 'Cybersecurity',
            self::DevopsCloud => 'DevOps/Cloud',
            self::SystemsProgramming => 'Systems Programming',
            self::SoftwareTestingQa => 'Software Testing/QA',
        };
    }
}
