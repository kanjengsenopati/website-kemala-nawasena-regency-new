<!DOCTYPE html>
<html lang="id">
<head>
    <meta charset="utf-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>{{ $profile?->seo_title ?: 'Kemala Nawasena Residence — Hunian Tropis Modern di Salatiga, Jawa Tengah' }}</title>
    <meta name="description" content="{{ $profile?->seo_description ?: 'Hunian arsitektural tropis modern persembahan PT Kemala Nawasena Propertindo — Kemala Nawasena Residence, Salatiga.' }}" />
    @if(!empty($profile?->favicon_url))
    <link rel="icon" href="{{ $profile->favicon_url }}" />
    @endif
    <link rel="preconnect" href="https://fonts.googleapis.com" />
    <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin />
    <link href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,500;0,600;0,700;1,500&family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500&family=Plus+Jakarta+Sans:wght@400;500;600;700;800&display=swap" rel="stylesheet" />
    @viteReactRefresh
    @vite(['resources/css/app.css', 'resources/js/main.tsx'])
</head>
<body class="bg-[#FAF8F4] text-[#1C1B18] antialiased selection:bg-[#9A6B3F]/20 selection:text-[#1C1B18]">
    <div id="root"></div>
</body>
</html>
