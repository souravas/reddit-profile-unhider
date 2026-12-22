# Artwork sources

[landscape.png](landscape.png) was created with the built-in image generation tool for the promotional backgrounds using the following prompt.

> Use case: illustration-story. Wide panoramic illustration, 2.5:1 aspect ratio, for a Chrome extension campaign about finding archived conversations. Art only, full bleed. A breathtaking, beautifully restrained Japanese screenprint travel poster landscape of layered alpine ridges receding into the haze, a winding pale apricot river through a deep violet valley, deep ink purple silhouetted pines at bottom corners, vivid vermilion orange sun in the right third, lavender mountains and peach sky. Delicate warm cream horizontal wisps of clouds, tiny flock of birds, fine analog risograph grain. Large simple angular shapes, flat gouache, crisp silhouettes, bold editorial design and sophisticated colour separations, selective detail, no outlines. Keep the top left half mostly open pale peach sky, mountain focal points toward right. Landscape continues to all edges. No people, no logo, no icons, absolutely no text or lettering, no margins, no border.

The [icon](../icons/icon.svg) is an original vector drawing. The promotional typography uses Fraunces and DM Sans from Fontsource. The rendering script loads fonts and illustrations locally. No fonts, promotional backgrounds, sample data or build dependencies ship in the extension.

Run `npm run assets` from the repository root to render the icons, capture the extension on fictional examples and rebuild the store images. System fonts in the actual extension can vary across platforms.
