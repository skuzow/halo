# Halo

A tool that turns a web page or a screenshot into a post-ready **Mockup**: the person gives a **Source**, styles the **Mockup** in the editor and **Exports** it.

## Language

**Mockup**:
The picture Halo makes: a **Shot** set in a **Frame** on a **Backdrop**, at one **Canvas** size.
_Avoid_: image, render, post

**Source**:
What a **Mockup** starts from: either a web address the person pastes or a screenshot they upload.
_Avoid_: input

**Sample**:
A web address Halo suggests on the Create page, which the person can pick instead of typing a **Source**.
_Avoid_: example, demo

**Capture**:
Halo's server opening a pasted web address and taking a screenshot of the top of the page, as a visitor with a desktop screen would first see it, which becomes the **Shot**. It shows whatever the site serves, cookie banners included, and Halo keeps neither the address nor the screenshot.
_Avoid_: scrape, fetch

**Colour scheme**:
Light or dark: what a **Capture** tells the site its visitor prefers. A site that follows the visitor's system setting answers in it; any other site looks the same either way.
_Avoid_: theme (Halo's own light or dark look), mode, appearance

**Shot**:
The screenshot shown inside the **Frame**, whether it was captured or uploaded. On the not-found page, Halo draws its own "404" page as the **Shot** of a **Mockup** of the missing address.
_Avoid_: screenshot (for the one in the Mockup), preview

**Frame**:
The window drawn around the **Shot**: Dark or Light (both browser windows with an address bar) or Plain.
_Avoid_: chrome, window, device

**Backdrop**:
The background painted behind the **Frame**, in one **Style**: Glow, Mesh, Blur, Solid or None.
_Avoid_: background, wallpaper

**Palette**:
The four colours read from the **Shot**, darkest first. Each of them is a **Swatch**.
_Avoid_: colours, theme

**Accent**:
The **Swatch** the person picked. It tints the **Backdrop** and the editor's controls.
_Avoid_: primary, brand colour

**Look**:
Every choice the person makes for a **Mockup** in the editor: **Canvas**, **Style**, **Accent**, **Frame**, the address bar's text, padding, corner radius and shadow. Undo and redo step through it.
_Avoid_: settings, options, config

**Canvas**:
The **Mockup**'s size: OG, 16:9, 1:1 or 4:5.
_Avoid_: aspect, format

**Export**:
Downloading a **Mockup** as PNG, JPEG or WebP, or copying it as PNG, at 1×, 2× or 3× its **Canvas** size. The format and scale are not part of the **Look**: undo and redo skip them, and each editor visit starts at PNG, 2×.
_Avoid_: save, render
