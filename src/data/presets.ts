import { PhoneReviewData } from '../types/phone';

export const SAMPLE_BLOGGER_HTML_SNIPPET = `<div class="separator" style="clear: both; text-align: center;"><a href="https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEhI5-NDpfoQ8Hk6qqJqc4xKRhyFKNPL7U9aVc6IglBGe7eC71fFIDqoiYJGVs4lNo5NY28W-igc1u618XaB5oU0BWxXVdlwmzr4T4zWr_RqNuHgYo32QUo2vUrwm4Y-E9KIWWBrCoo2rxMfVXevxt1eH-Cs7lIUuJ5GvS7Dip6xvQnMpQefMGvy-PbrinNg/s600/GDL-GigaX-Y32-Autumn-Orange.webp" style="clear: left; float: left; margin-bottom: 1em; margin-right: 1em;"><img border="0" data-original-height="600" data-original-width="600" height="320" src="https://blogger.googleusercontent.com/img/b/R29vZ2xl/AVvXsEhI5-NDpfoQ8Hk6qqJqc4xKRhyFKNPL7U9aVc6IglBGe7eC71fFIDqoiYJGVs4lNo5NY28W-igc1u618XaB5oU0BWxXVdlwmzr4T4zWr_RqNuHgYo32QUo2vUrwm4Y-E9KIWWBrCoo2rxMfVXevxt1eH-Cs7lIUuJ5GvS7Dip6xvQnMpQefMGvy-PbrinNg/s320/GDL-GigaX-Y32-Autumn-Orange.webp" width="320" /></a></div>`;

export const PHONE_PRESETS: PhoneReviewData[] = [
  {
    id: 'infinix-smart-20-hd',
    name: 'Infinix Smart 20 HD',
    brand: 'Infinix',
    badge: 'EXPECTED / UNOFFICIAL',
    variantsMeta: '3GB RAM / 64GB Storage',
    price: '৳15,000',
    updatedDate: 'November 15, 2026',
    ctaLabel: 'View Prices',
    images: [
      {
        id: 'inf-1',
        url: '/src/assets/images/phone_infinix_orange_1794822162954.webp',
        alt: 'Infinix Smart 20 HD Sunlike Orange',
      },
      {
        id: 'inf-2',
        url: '/src/assets/images/phone_infinix_silver_1794822163146.webp',
        alt: 'Infinix Smart 20 HD Silver Dancer',
      },
      {
        id: 'inf-3',
        url: '/src/assets/images/phone_honor_t10_1794822162504.webp',
        alt: 'Infinix Smart 20 HD Night Pulse',
      },
      {
        id: 'inf-4',
        url: '/src/assets/images/phone_gdl_orange_1794822163547.webp',
        alt: 'Infinix Smart 20 HD Front & Back',
      },
    ],
    quick: {
      releaseDate: 'October 2026',
      os: 'Android 15, XOS 15.1',
      display: '6.67" IPS LCD, 120Hz',
      mainCamera: '8 MP, AF (1440p)',
      ram: '3 GB',
      battery: '5000 mAh · 15W Wired',
    },
    scores: {
      design: 7,
      display: 6,
      performance: 4,
      camera: 2,
      connectivity: 8,
      features: 7,
      battery: 8,
      usability: 7,
    },
    scoreNote:
      'Note: Overall score (6.1/10) is an editorial estimate based on hardware specifications relative to the budget smartphone segment.',
    sections: [
      {
        id: 'pr-general',
        title: 'General',
        rows: [
          { id: 'g1', label: 'Brand', value: 'Infinix' },
          { id: 'g2', label: 'Model', value: 'Infinix Smart 20 HD (X6725)' },
          { id: 'g3', label: 'Device', value: 'Smartphone' },
        ],
      },
      {
        id: 'pr-launch',
        title: 'Launch',
        rows: [
          { id: 'l1', label: 'Announced', value: 'October 06, 2026' },
          { id: 'l2', label: 'Status', value: 'Available (Released October 2026)' },
        ],
      },
      {
        id: 'pr-network',
        title: 'Network',
        rows: [
          { id: 'n1', label: 'Technology', value: 'GSM / HSPA / LTE' },
          { id: 'n2', label: '2G Bands', value: 'GSM 850 / 900 / 1800 / 1900' },
          {
            id: 'n3',
            label: '3G Bands',
            value: 'HSDPA 850 / 900 / 1700(AWS) / 1900 / 2100',
          },
          {
            id: 'n4',
            label: '4G Bands',
            value: '1, 2, 3, 4, 5, 7, 8, 20, 28, 38, 40, 41',
          },
          { id: 'n5', label: '5G Bands', value: 'Not Supported' },
          { id: 'n6', label: 'Speed', value: 'HSPA, LTE' },
        ],
      },
      {
        id: 'pr-body',
        title: 'Body',
        rows: [
          {
            id: 'b1',
            label: 'Dimensions',
            value: '165.6 x 77 x 8.3 mm (6.52 x 3.03 x 0.33 in)',
          },
          { id: 'b2', label: 'Weight', value: 'Not Specified' },
          { id: 'b3', label: 'SIM', value: 'Dual Nano-SIM' },
          {
            id: 'b4',
            label: 'Protection',
            value: 'IP64 dust tight & splash resistant; Drop resistant up to 1.5m',
          },
        ],
      },
      {
        id: 'pr-display',
        title: 'Display',
        rows: [
          { id: 'd1', label: 'Type', value: 'IPS LCD, 700 nits (HBM)' },
          {
            id: 'd2',
            label: 'Size',
            value: '6.67 inches, 107.4 cm² (~84.2% screen-to-body ratio)',
          },
          {
            id: 'd3',
            label: 'Resolution',
            value: '720 x 1600 pixels, 20:9 ratio (~263 ppi density)',
          },
          { id: 'd4', label: 'Refresh Rate', value: '120Hz' },
          { id: 'd5', label: 'Protection', value: 'Standard Glass' },
        ],
      },
      {
        id: 'pr-platform',
        title: 'Platform',
        rows: [
          { id: 'p1', label: 'OS', value: 'Android 15, XOS 15.1' },
          { id: 'p2', label: 'Chipset', value: 'Unisoc T7250 (12 nm)' },
          {
            id: 'p3',
            label: 'CPU',
            value: 'Octa-core (2x1.8 GHz Cortex-A75 & 6x1.6 GHz Cortex-A55)',
          },
          { id: 'p4', label: 'GPU', value: 'Mali-G57 MP1' },
        ],
      },
      {
        id: 'pr-performance',
        title: 'Performance',
        rows: [
          { id: 'pf1', label: 'Benchmark', value: 'Entry-level Unisoc T7250 (12 nm)' },
          { id: 'pf2', label: 'Gaming', value: 'Suitable for casual & light games' },
          { id: 'pf3', label: 'Performance Score', value: '4 / 10' },
        ],
      },
      {
        id: 'pr-memory',
        title: 'Memory',
        rows: [
          { id: 'm1', label: 'Card Slot', value: 'microSDXC (dedicated slot)' },
          { id: 'm2', label: 'Internal Storage', value: '64 GB (eMMC 5.1)' },
          { id: 'm3', label: 'RAM', value: '3 GB' },
        ],
      },
      {
        id: 'pr-camera',
        title: 'Camera',
        rows: [
          {
            id: 'c1',
            label: 'Main Camera',
            value: '8 MP, f/2.0, 27mm (wide), 1/4.0", 1.12µm, AF',
          },
          { id: 'c2', label: 'Features', value: 'Dual-LED flash, panorama' },
          { id: 'c3', label: 'Video', value: '1440p@30fps, 1080p@30fps' },
          { id: 'c4', label: 'Selfie Camera', value: '8 MP, f/2.0 (wide)' },
          { id: 'c5', label: 'Selfie Video', value: '1440p@30fps, 1080p@30fps' },
        ],
      },
      {
        id: 'pr-sound',
        title: 'Sound',
        rows: [
          { id: 's1', label: 'Loudspeaker', value: 'Yes, with stereo speakers' },
          { id: 's2', label: '3.5mm Jack', value: 'Yes' },
        ],
      },
      {
        id: 'pr-connectivity',
        title: 'Connectivity',
        rows: [
          { id: 'co1', label: 'WLAN', value: 'Wi-Fi 802.11 a/b/g/n/ac, dual-band' },
          { id: 'co2', label: 'Bluetooth', value: 'Yes' },
          { id: 'co3', label: 'GPS', value: 'Yes, with GPS' },
          { id: 'co4', label: 'NFC', value: 'Yes' },
          {
            id: 'co5',
            label: 'USB',
            value: 'USB Type-C 2.0, OTG (with Infrared & FM Radio)',
          },
        ],
      },
      {
        id: 'pr-features',
        title: 'Features',
        rows: [
          { id: 'f1', label: 'Sensors', value: 'Accelerometer, proximity, compass' },
          { id: 'f2', label: 'Fingerprint', value: 'Side-mounted' },
        ],
      },
      {
        id: 'pr-battery',
        title: 'Battery',
        rows: [
          { id: 'ba1', label: 'Type', value: 'Non-removable Li-Po' },
          { id: 'ba2', label: 'Capacity', value: '5000 mAh' },
          { id: 'ba3', label: 'Charging', value: '15W wired, 5W reverse wired' },
        ],
      },
      {
        id: 'pr-more',
        title: 'More',
        rows: [
          {
            id: 'mo1',
            label: 'Colors',
            value: 'Night Pulse, Silver Dancer, Sunlike Orange',
          },
          { id: 'mo2', label: 'Price', value: '৳15,000 (Expected in Bangladesh)' },
        ],
      },
    ],
  },
  {
    id: 'gdl-gigax-y32',
    name: 'GDL GigaX Y32',
    brand: 'GDL',
    badge: 'OFFICIAL',
    variantsMeta: '4GB RAM / 64GB Storage',
    price: '৳16,999',
    updatedDate: 'November 16, 2026',
    ctaLabel: 'View Prices',
    images: [
      {
        id: 'gdl-1',
        url: '/src/assets/images/phone_gdl_orange_1794822163547.webp',
        alt: 'GDL GigaX Y32 Autumn Orange',
      },
    ],
    quick: {
      releaseDate: 'November 15, 2026',
      os: 'Android 16',
      display: '6.67" IPS LCD, 120Hz',
      mainCamera: '50 MP Triple (1080p)',
      ram: '4 GB',
      battery: '5000 mAh · 18W Wired',
    },
    scores: {
      design: 8,
      display: 7,
      performance: 5,
      camera: 5,
      connectivity: 6,
      features: 8,
      battery: 8,
      usability: 6,
    },
    scoreNote:
      'Note: Overall score (6.6/10) is an editorial estimate based on hardware specifications relative to the budget smartphone segment.',
    sections: [
      {
        id: 'pr-general',
        title: 'General',
        rows: [
          { id: 'g1', label: 'Brand', value: 'GDL' },
          { id: 'g2', label: 'Model', value: 'GDL GigaX Y32' },
          { id: 'g3', label: 'Device', value: 'Smartphone' },
        ],
      },
      {
        id: 'pr-launch',
        title: 'Launch',
        rows: [
          { id: 'l1', label: 'Announced', value: 'November 15, 2026' },
          { id: 'l2', label: 'Status', value: 'Available (Released November 15, 2026)' },
        ],
      },
      {
        id: 'pr-network',
        title: 'Network',
        rows: [
          { id: 'n1', label: 'Technology', value: 'GSM / HSPA / LTE' },
          { id: 'n2', label: '2G Bands', value: 'GSM B2, B3, B5, B8' },
          { id: 'n3', label: '3G Bands', value: 'HSPA B1, B8' },
          { id: 'n4', label: '4G Bands', value: 'FDD B1, B3, B8 / TDD B38, B40, B41' },
          { id: 'n5', label: '5G Bands', value: 'Not Supported' },
          { id: 'n6', label: 'Speed', value: 'HSPA+, LTE' },
        ],
      },
      {
        id: 'pr-body',
        title: 'Body',
        rows: [
          { id: 'b1', label: 'Dimensions', value: '165.72 × 76.7 × 8.5 mm' },
          { id: 'b2', label: 'Weight', value: 'Not Specified' },
          {
            id: 'b3',
            label: 'SIM',
            value: 'Dual Nano-SIM (with dedicated microSD slot)',
          },
          { id: 'b4', label: 'Protection', value: 'IP64 dust and water resistant' },
        ],
      },
      {
        id: 'pr-display',
        title: 'Display',
        rows: [
          { id: 'd1', label: 'Type', value: 'IPS LCD, 500 nits' },
          { id: 'd2', label: 'Size', value: '6.67 inches' },
          { id: 'd3', label: 'Resolution', value: '720 x 1600 pixels' },
          { id: 'd4', label: 'Refresh Rate', value: '120Hz' },
          { id: 'd5', label: 'Protection', value: 'Standard Glass' },
        ],
      },
      {
        id: 'pr-platform',
        title: 'Platform',
        rows: [
          { id: 'p1', label: 'OS', value: 'Android 16' },
          { id: 'p2', label: 'Chipset', value: 'MediaTek Helio G816 (12 nm)' },
          {
            id: 'p3',
            label: 'CPU',
            value: 'Octa-core (2x2.0 GHz Cortex-A75 & 6x1.7 GHz Cortex-A55)',
          },
          { id: 'p4', label: 'GPU', value: 'Mali-G52 MP2' },
        ],
      },
      {
        id: 'pr-performance',
        title: 'Performance',
        rows: [
          { id: 'pf1', label: 'Benchmark', value: 'MediaTek Helio G816 (12 nm)' },
          { id: 'pf2', label: 'Gaming', value: 'Suitable for casual & everyday gaming' },
          { id: 'pf3', label: 'Performance Score', value: '5 / 10' },
        ],
      },
      {
        id: 'pr-memory',
        title: 'Memory',
        rows: [
          { id: 'm1', label: 'Card Slot', value: 'microSD card (dedicated)' },
          { id: 'm2', label: 'Internal Storage', value: '64 GB' },
          { id: 'm3', label: 'RAM', value: '4 GB' },
        ],
      },
      {
        id: 'pr-camera',
        title: 'Camera',
        rows: [
          {
            id: 'c1',
            label: 'Main Camera',
            value: '50 MP + Dual Auxiliary Lenses (Triple)',
          },
          { id: 'c2', label: 'Features', value: 'LED flash, HDR, Panorama' },
          { id: 'c3', label: 'Video', value: '1080p@30fps' },
          { id: 'c4', label: 'Selfie Camera', value: '8 MP' },
          { id: 'c5', label: 'Selfie Video', value: '1080p@30fps' },
        ],
      },
      {
        id: 'pr-sound',
        title: 'Sound',
        rows: [
          { id: 's1', label: 'Loudspeaker', value: 'Yes' },
          { id: 's2', label: '3.5mm Jack', value: 'No' },
        ],
      },
      {
        id: 'pr-connectivity',
        title: 'Connectivity',
        rows: [
          { id: 'co1', label: 'WLAN', value: 'Wi-Fi 802.11 a/b/g/n/ac' },
          { id: 'co2', label: 'Bluetooth', value: 'Yes, v5.0' },
          { id: 'co3', label: 'GPS', value: 'Yes' },
          { id: 'co4', label: 'NFC', value: 'No' },
          { id: 'co5', label: 'USB', value: 'USB Type-C (No Infrared)' },
        ],
      },
      {
        id: 'pr-features',
        title: 'Features',
        rows: [
          { id: 'f1', label: 'Sensors', value: 'G-sensor, proximity, light sensor' },
          { id: 'f2', label: 'Fingerprint', value: 'Side-mounted' },
        ],
      },
      {
        id: 'pr-battery',
        title: 'Battery',
        rows: [
          { id: 'ba1', label: 'Type', value: 'Non-removable Li-Po' },
          { id: 'ba2', label: 'Capacity', value: '5000 mAh' },
          { id: 'ba3', label: 'Charging', value: '18W wired' },
        ],
      },
      {
        id: 'pr-more',
        title: 'More',
        rows: [
          {
            id: 'mo1',
            label: 'Colors',
            value: 'Autumn Orange, Sleek Black, Sapphire Blue',
          },
          {
            id: 'mo2',
            label: 'Price',
            value: '৳16,999 Official (৳16,990 + VAT in Bangladesh)',
          },
        ],
      },
    ],
  },
  {
    id: 'honor-choice-t10',
    name: 'Honor Choice T10',
    brand: 'Honor',
    badge: 'EXPECTED / UNOFFICIAL',
    variantsMeta: '3GB 32GB / 4GB 64GB / 4GB 128GB',
    price: '৳15,000',
    updatedDate: 'November 15, 2026',
    ctaLabel: 'View Prices',
    images: [
      {
        id: 'hon-1',
        url: '/src/assets/images/phone_honor_t10_1794822162504.webp',
        alt: 'Honor Choice T10 Black',
      },
    ],
    quick: {
      releaseDate: 'May 2026',
      os: 'Android 15 / 16 (Go edition)',
      display: '6.75" IPS LCD, 90Hz',
      mainCamera: '13 MP, AF',
      ram: '3 GB / 4 GB',
      battery: '5000 mAh · 10W Wired',
    },
    scores: {
      design: 7,
      display: 6,
      performance: 4,
      camera: 3,
      connectivity: 6,
      features: 7,
      battery: 8,
      usability: 6,
    },
    scoreNote:
      'Note: Overall score (5.9/10) is an editorial estimate based on hardware specifications relative to the budget smartphone segment.',
    sections: [
      {
        id: 'pr-general',
        title: 'General',
        rows: [
          { id: 'g1', label: 'Brand', value: 'Honor' },
          { id: 'g2', label: 'Model', value: 'Honor Choice T10 (BLK-L03, BLK-L09)' },
          { id: 'g3', label: 'Device', value: 'Smartphone' },
        ],
      },
      {
        id: 'pr-launch',
        title: 'Launch',
        rows: [
          { id: 'l1', label: 'Announced', value: 'May 2026' },
          { id: 'l2', label: 'Status', value: 'Available (Released May 2026)' },
        ],
      },
      {
        id: 'pr-network',
        title: 'Network',
        rows: [
          { id: 'n1', label: 'Technology', value: 'GSM / HSPA / LTE' },
          { id: 'n2', label: '2G Bands', value: 'GSM 850 / 900 / 1800 / 1900' },
          { id: 'n3', label: '3G Bands', value: 'HSDPA 850 / 900 / 2100' },
          { id: 'n4', label: '4G Bands', value: 'LTE' },
          { id: 'n5', label: '5G Bands', value: 'Not Supported' },
          { id: 'n6', label: 'Speed', value: 'HSPA, LTE' },
        ],
      },
      {
        id: 'pr-body',
        title: 'Body',
        rows: [
          {
            id: 'b1',
            label: 'Dimensions',
            value: '168.8 x 78.4 x 8.8 mm (6.65 x 3.09 x 0.35 in)',
          },
          { id: 'b2', label: 'Weight', value: 'Not Specified' },
          { id: 'b3', label: 'SIM', value: 'Dual Nano-SIM' },
          {
            id: 'b4',
            label: 'Protection',
            value: 'Glass front, plastic back & frame; Drop resistant up to 1m',
          },
        ],
      },
      {
        id: 'pr-display',
        title: 'Display',
        rows: [
          { id: 'd1', label: 'Type', value: 'IPS LCD' },
          {
            id: 'd2',
            label: 'Size',
            value: '6.75 inches, 110.0 cm² (~83.1% screen-to-body ratio)',
          },
          {
            id: 'd3',
            label: 'Resolution',
            value: '720 x 1600 pixels, 20:9 ratio (~260 ppi density)',
          },
          { id: 'd4', label: 'Refresh Rate', value: '90Hz' },
          { id: 'd5', label: 'Protection', value: 'Standard Glass' },
        ],
      },
      {
        id: 'pr-platform',
        title: 'Platform',
        rows: [
          {
            id: 'p1',
            label: 'OS',
            value: 'Android 15 (Go edition) or Android 16 (Go edition)',
          },
          {
            id: 'p2',
            label: 'Chipset',
            value: 'Unisoc T7250 (12 nm) / Unisoc T610 (12 nm)',
          },
          {
            id: 'p3',
            label: 'CPU',
            value:
              'Octa-core (2x1.8 GHz Cortex-A75 & 6x1.6 GHz / 1.8 GHz Cortex-A55)',
          },
          { id: 'p4', label: 'GPU', value: 'Mali-G57 MP1 / Mali-G52 MP2' },
        ],
      },
      {
        id: 'pr-performance',
        title: 'Performance',
        rows: [
          {
            id: 'pf1',
            label: 'Benchmark',
            value: 'Entry-level Unisoc 12nm Architecture',
          },
          { id: 'pf2', label: 'Gaming', value: 'Suitable for light & casual games' },
          { id: 'pf3', label: 'Performance Score', value: '4 / 10' },
        ],
      },
      {
        id: 'pr-memory',
        title: 'Memory',
        rows: [
          { id: 'm1', label: 'Card Slot', value: 'microSDXC (dedicated slot)' },
          {
            id: 'm2',
            label: 'Internal Storage',
            value: '32 GB / 64 GB / 128 GB (eMMC 5.1)',
          },
          { id: 'm3', label: 'RAM', value: '3 GB / 4 GB' },
        ],
      },
      {
        id: 'pr-camera',
        title: 'Camera',
        rows: [
          { id: 'c1', label: 'Main Camera', value: '13 MP, Autofocus (AF)' },
          { id: 'c2', label: 'Features', value: 'LED flash' },
          { id: 'c3', label: 'Video', value: '1080p@30fps' },
          { id: 'c4', label: 'Selfie Camera', value: '5 MP' },
          { id: 'c5', label: 'Selfie Video', value: '1080p@30fps' },
        ],
      },
      {
        id: 'pr-sound',
        title: 'Sound',
        rows: [
          { id: 's1', label: 'Loudspeaker', value: 'Yes' },
          { id: 's2', label: '3.5mm Jack', value: 'Yes' },
        ],
      },
      {
        id: 'pr-connectivity',
        title: 'Connectivity',
        rows: [
          { id: 'co1', label: 'WLAN', value: 'Wi-Fi 802.11 a/b/g/n/ac, dual-band' },
          { id: 'co2', label: 'Bluetooth', value: 'Yes' },
          { id: 'co3', label: 'GPS', value: 'Yes, with GPS' },
          { id: 'co4', label: 'NFC', value: 'No' },
          { id: 'co5', label: 'USB', value: 'USB Type-C' },
        ],
      },
      {
        id: 'pr-features',
        title: 'Features',
        rows: [
          { id: 'f1', label: 'Sensors', value: 'Standard Budget Sensors' },
          { id: 'f2', label: 'Fingerprint', value: 'Supported' },
        ],
      },
      {
        id: 'pr-battery',
        title: 'Battery',
        rows: [
          { id: 'ba1', label: 'Type', value: 'Non-removable Li-Po' },
          { id: 'ba2', label: 'Capacity', value: '5000 mAh' },
          { id: 'ba3', label: 'Charging', value: '10W wired' },
        ],
      },
      {
        id: 'pr-more',
        title: 'More',
        rows: [
          { id: 'mo1', label: 'Colors', value: 'Black, Silver' },
          { id: 'mo2', label: 'Price', value: '৳15,000 (Expected in Bangladesh)' },
        ],
      },
    ],
  },
];

export function createBlankPhoneTemplate(): PhoneReviewData {
  return {
    id: `custom-${Date.now()}`,
    name: 'New Smartphone Model',
    brand: 'Brand',
    badge: 'OFFICIAL',
    variantsMeta: '4GB RAM / 128GB Storage',
    price: '৳18,999',
    updatedDate: 'November 16, 2026',
    ctaLabel: 'View Prices',
    images: [],
    quick: {
      releaseDate: 'November 2026',
      os: 'Android 16',
      display: '6.7" AMOLED, 120Hz',
      mainCamera: '50 MP, OIS',
      ram: '6 GB / 8 GB',
      battery: '5000 mAh · 33W Wired',
    },
    scores: {
      design: 7,
      display: 8,
      performance: 6,
      camera: 6,
      connectivity: 7,
      features: 7,
      battery: 8,
      usability: 7,
    },
    scoreNote:
      'Note: Overall score is an editorial estimate based on hardware specifications relative to its price segment.',
    sections: [
      {
        id: 'pr-general',
        title: 'General',
        rows: [
          { id: 'bg1', label: 'Brand', value: 'Brand' },
          { id: 'bg2', label: 'Model', value: 'Model Name' },
          { id: 'bg3', label: 'Device', value: 'Smartphone' },
        ],
      },
      {
        id: 'pr-launch',
        title: 'Launch',
        rows: [
          { id: 'bl1', label: 'Announced', value: 'November 2026' },
          { id: 'bl2', label: 'Status', value: 'Available' },
        ],
      },
      {
        id: 'pr-network',
        title: 'Network',
        rows: [
          { id: 'bn1', label: 'Technology', value: 'GSM / HSPA / LTE' },
          { id: 'bn2', label: '5G Bands', value: 'Not Supported' },
        ],
      },
      {
        id: 'pr-body',
        title: 'Body',
        rows: [
          { id: 'bb1', label: 'Dimensions', value: '164.0 x 76.0 x 8.2 mm' },
          { id: 'bb2', label: 'SIM', value: 'Dual Nano-SIM' },
        ],
      },
      {
        id: 'pr-display',
        title: 'Display',
        rows: [
          { id: 'bd1', label: 'Type', value: 'AMOLED, 120Hz' },
          { id: 'bd2', label: 'Size', value: '6.7 inches' },
          { id: 'bd3', label: 'Resolution', value: '1080 x 2400 pixels' },
        ],
      },
      {
        id: 'pr-platform',
        title: 'Platform',
        rows: [
          { id: 'bp1', label: 'OS', value: 'Android 16' },
          { id: 'bp2', label: 'Chipset', value: 'Octa-core Processor' },
        ],
      },
      {
        id: 'pr-performance',
        title: 'Performance',
        rows: [{ id: 'bpf1', label: 'Performance Score', value: '6 / 10' }],
      },
      {
        id: 'pr-memory',
        title: 'Memory',
        rows: [
          { id: 'bm1', label: 'Card Slot', value: 'microSDXC' },
          { id: 'bm2', label: 'Internal Storage', value: '128 GB' },
          { id: 'bm3', label: 'RAM', value: '6 GB' },
        ],
      },
      {
        id: 'pr-camera',
        title: 'Camera',
        rows: [
          { id: 'bc1', label: 'Main Camera', value: '50 MP, AF' },
          { id: 'bc2', label: 'Selfie Camera', value: '16 MP' },
        ],
      },
      {
        id: 'pr-sound',
        title: 'Sound',
        rows: [
          { id: 'bs1', label: 'Loudspeaker', value: 'Yes' },
          { id: 'bs2', label: '3.5mm Jack', value: 'Yes' },
        ],
      },
      {
        id: 'pr-connectivity',
        title: 'Connectivity',
        rows: [
          { id: 'bco1', label: 'WLAN', value: 'Wi-Fi 802.11 a/b/g/n/ac' },
          { id: 'bco2', label: 'USB', value: 'USB Type-C' },
        ],
      },
      {
        id: 'pr-features',
        title: 'Features',
        rows: [{ id: 'bf1', label: 'Fingerprint', value: 'Side-mounted' }],
      },
      {
        id: 'pr-battery',
        title: 'Battery',
        rows: [
          { id: 'bba1', label: 'Capacity', value: '5000 mAh' },
          { id: 'bba2', label: 'Charging', value: '33W wired' },
        ],
      },
      {
        id: 'pr-more',
        title: 'More',
        rows: [
          { id: 'bmo1', label: 'Colors', value: 'Black, Silver' },
          { id: 'bmo2', label: 'Price', value: '৳18,999' },
        ],
      },
    ],
  };
}
