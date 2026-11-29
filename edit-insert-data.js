window.intrinsicEditInsertCases = [
  {
    "id": "tractor",
    "name": "Country Road",
    "foreground": "assets/paper-edit-insert/tractor/foreground.webp",
    "editedForeground": null,
    "changes": [
      {
        "id": "albedo",
        "label": "Albedo",
        "before": "assets/paper-edit-insert/tractor/albedo-before.webp",
        "after": "assets/paper-edit-insert/tractor/albedo-after.jpg",
        "beforeLabel": "Original",
        "afterLabel": "Blue paint"
      }
    ],
    "background": "assets/paper-edit-insert/tractor/target-background.jpg",
    "result": "assets/paper-edit-insert/tractor/insertion-result.jpg",
    "backgroundSize": [
      1024,
      1024
    ],
    "resultSize": [
      1024,
      1024
    ],
    "appliedTogether": false,
    "editPresetLabel": "Blue paint",
    "objectName": "Tractor"
  },
  {
    "id": "plant",
    "name": "Washroom",
    "foreground": "assets/paper-edit-insert/plant/foreground.webp",
    "editedForeground": null,
    "changes": [
      {
        "id": "metalness",
        "label": "Metalness",
        "before": "assets/paper-edit-insert/plant/metalness-before.webp",
        "after": "assets/paper-edit-insert/plant/metalness-after.jpg",
        "beforeLabel": "Original",
        "afterLabel": "Metal pot · 1"
      }
    ],
    "background": "assets/paper-edit-insert/plant/target-background.jpg",
    "result": "assets/paper-edit-insert/plant/insertion-result.jpg",
    "backgroundSize": [
      1024,
      1024
    ],
    "resultSize": [
      1024,
      1024
    ],
    "appliedTogether": false,
    "editPresetLabel": "Metal pot",
    "objectName": "Potted plant"
  },
  {
    "id": "folding-table",
    "name": "Sunlit Room",
    "foreground": "assets/paper-edit-insert/folding-table/foreground.webp",
    "editedForeground": null,
    "changes": [
      {
        "id": "transmission",
        "label": "Transmission",
        "before": "assets/paper-edit-insert/folding-table/transmission-before.webp",
        "after": "assets/paper-edit-insert/folding-table/transmission-after.jpg",
        "beforeLabel": "Original",
        "afterLabel": "Clear legs · 1"
      },
      {
        "id": "roughness",
        "label": "Roughness",
        "before": "assets/paper-edit-insert/folding-table/roughness-before.webp",
        "after": "assets/paper-edit-insert/folding-table/roughness-after.jpg",
        "beforeLabel": "Original",
        "afterLabel": "Smooth legs · 0.04"
      }
    ],
    "background": "assets/paper-edit-insert/folding-table/target-background.jpg",
    "result": "assets/paper-edit-insert/folding-table/insertion-result.jpg",
    "backgroundSize": [
      1024,
      1024
    ],
    "resultSize": [
      1024,
      1024
    ],
    "appliedTogether": true,
    "editPresetLabel": "Clear, smooth legs",
    "objectName": "Folding table"
  },
  {
    "id": "glass",
    "name": "Wooden Table",
    "foreground": "assets/paper-edit-insert/glass/foreground.webp",
    "editedForeground": null,
    "changes": [
      {
        "id": "albedo",
        "label": "Albedo",
        "before": "assets/paper-edit-insert/glass/albedo-before.webp",
        "after": "assets/paper-edit-insert/glass/albedo-after.jpg",
        "beforeLabel": "Original",
        "afterLabel": "Orange"
      },
      {
        "id": "transmission",
        "label": "Transmission",
        "before": "assets/paper-edit-insert/glass/transmission-before.webp",
        "after": "assets/paper-edit-insert/glass/transmission-after.jpg",
        "beforeLabel": "Original",
        "afterLabel": "Opaque · 0"
      }
    ],
    "background": "assets/paper-edit-insert/glass/target-background.jpg",
    "result": "assets/paper-edit-insert/glass/insertion-result.jpg",
    "backgroundSize": [
      1024,
      1024
    ],
    "resultSize": [
      1024,
      1024
    ],
    "appliedTogether": true,
    "editPresetLabel": "Opaque orange cup",
    "objectName": "Glass cup"
  },
  {
    "id": "teaser-courtyard",
    "name": "Courtyard",
    "foreground": "assets/explorer/A-foreground.webp",
    "editedForeground": "assets/explorer/A-edited.webp",
    "foregrounds": [
      {
        "id": "A",
        "name": "Cat figurine",
        "before": "assets/explorer/A-foreground.webp",
        "after": "assets/explorer/A-edited.webp"
      },
      {
        "id": "C",
        "name": "Floral jug",
        "before": "assets/explorer/C-foreground.webp",
        "after": "assets/explorer/C-edited.webp"
      }
    ],
    "changes": [
      {
        "objectId": "A",
        "objectName": "Cat figurine",
        "id": "albedo",
        "label": "Albedo",
        "before": "assets/explorer/A-albedo.webp",
        "after": "assets/explorer/A-edit.webp",
        "beforeLabel": "Original",
        "afterLabel": "Wood texture"
      },
      {
        "objectId": "C",
        "objectName": "Floral jug",
        "id": "transmission",
        "label": "Transmission",
        "before": "assets/explorer/C-transmission.webp",
        "after": "assets/explorer/C-edit.webp",
        "beforeLabel": "Original",
        "afterLabel": "Glass · 0.97"
      }
    ],
    "background": "assets/teaser-pair-insertion/courtyard-background.webp",
    "result": "assets/teaser-pair-insertion/courtyard-result.webp",
    "backgroundSize": [
      1320,
      880
    ],
    "resultSize": [
      1320,
      880
    ],
    "appliedTogether": true,
    "editPresetLabel": "Wood texture + Glass · 0.97",
    "objectName": "Cat figurine + Floral jug"
  },
  {
    "id": "teaser-kitchen",
    "name": "Kitchen",
    "foreground": "assets/explorer/B-foreground.webp",
    "editedForeground": "assets/explorer/B-edited.webp",
    "foregrounds": [
      {
        "id": "B",
        "name": "Blossom vase",
        "before": "assets/explorer/B-foreground.webp",
        "after": "assets/explorer/B-edited.webp"
      },
      {
        "id": "C",
        "name": "Floral jug",
        "before": "assets/explorer/C-foreground.webp",
        "after": "assets/explorer/C-edited.webp"
      }
    ],
    "changes": [
      {
        "objectId": "B",
        "objectName": "Blossom vase",
        "id": "metalness",
        "label": "Metalness",
        "before": "assets/explorer/B-metalness.webp",
        "after": "assets/explorer/B-edit.webp",
        "beforeLabel": "Original",
        "afterLabel": "Metal vase · 1"
      },
      {
        "objectId": "C",
        "objectName": "Floral jug",
        "id": "transmission",
        "label": "Transmission",
        "before": "assets/explorer/C-transmission.webp",
        "after": "assets/explorer/C-edit.webp",
        "beforeLabel": "Original",
        "afterLabel": "Glass · 0.97"
      }
    ],
    "background": "assets/teaser-pair-insertion/kitchen-background.webp",
    "result": "assets/teaser-pair-insertion/kitchen-result.webp",
    "backgroundSize": [
      1320,
      880
    ],
    "resultSize": [
      1320,
      880
    ],
    "appliedTogether": true,
    "editPresetLabel": "Metal vase · 1 + Glass · 0.97",
    "objectName": "Blossom vase + Floral jug"
  },
  {
    "id": "teaser-living-room",
    "name": "Living Room",
    "foreground": "assets/explorer/C-foreground.webp",
    "editedForeground": "assets/explorer/C-edited.webp",
    "foregrounds": [
      {
        "id": "C",
        "name": "Floral jug",
        "before": "assets/explorer/C-foreground.webp",
        "after": "assets/explorer/C-edited.webp"
      },
      {
        "id": "D",
        "name": "Retro robot",
        "before": "assets/explorer/D-foreground.webp",
        "after": "assets/explorer/D-edited.webp"
      }
    ],
    "changes": [
      {
        "objectId": "C",
        "objectName": "Floral jug",
        "id": "transmission",
        "label": "Transmission",
        "before": "assets/explorer/C-transmission.webp",
        "after": "assets/explorer/C-edit.webp",
        "beforeLabel": "Original",
        "afterLabel": "Glass · 0.97"
      },
      {
        "objectId": "D",
        "objectName": "Retro robot",
        "id": "emission",
        "label": "Emission",
        "before": "assets/explorer/D-emission.webp",
        "after": "assets/explorer/D-edit.webp",
        "beforeLabel": "Original",
        "afterLabel": "Cyan screen · 8"
      }
    ],
    "background": "assets/teaser-pair-insertion/living-room-background.webp",
    "result": "assets/teaser-pair-insertion/living-room-result.webp",
    "backgroundSize": [
      1320,
      880
    ],
    "resultSize": [
      1320,
      880
    ],
    "appliedTogether": true,
    "editPresetLabel": "Glass · 0.97 + Cyan screen · 8",
    "objectName": "Floral jug + Retro robot"
  },
  {
    "id": "teaser-studio",
    "name": "Studio",
    "foreground": "assets/explorer/B-foreground.webp",
    "editedForeground": "assets/explorer/B-edited.webp",
    "foregrounds": [
      {
        "id": "B",
        "name": "Blossom vase",
        "before": "assets/explorer/B-foreground.webp",
        "after": "assets/explorer/B-edited.webp"
      },
      {
        "id": "D",
        "name": "Retro robot",
        "before": "assets/explorer/D-foreground.webp",
        "after": "assets/explorer/D-edited.webp"
      }
    ],
    "changes": [
      {
        "objectId": "B",
        "objectName": "Blossom vase",
        "id": "metalness",
        "label": "Metalness",
        "before": "assets/explorer/B-metalness.webp",
        "after": "assets/explorer/B-edit.webp",
        "beforeLabel": "Original",
        "afterLabel": "Metal vase · 1"
      },
      {
        "objectId": "D",
        "objectName": "Retro robot",
        "id": "emission",
        "label": "Emission",
        "before": "assets/explorer/D-emission.webp",
        "after": "assets/explorer/D-edit.webp",
        "beforeLabel": "Original",
        "afterLabel": "Cyan screen · 8"
      }
    ],
    "background": "assets/teaser-pair-insertion/studio-background.webp",
    "result": "assets/teaser-pair-insertion/studio-result.webp",
    "backgroundSize": [
      1320,
      880
    ],
    "resultSize": [
      1320,
      880
    ],
    "appliedTogether": true,
    "editPresetLabel": "Metal vase · 1 + Cyan screen · 8",
    "objectName": "Blossom vase + Retro robot"
  }
];
