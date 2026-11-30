# Aperture · KickStart judging site

Aperture compares AI companion releases with simulated conversations and produces signed evidence for review.

[Open the judging site](https://chlooood.github.io/aperture-kickstart/) · [Open the Lumi demo](https://chlooood.github.io/aperture-kickstart/demo/)

![Aperture judging site](preview.png)

The landing page explains the testing approach, external review, and pricing. Explore the fictional Lumi release history, run a sample pre-release check, and export a sample report from the demo.

This repository contains the public static site. The landing page drives a WebGL iris with scroll position and shows a still image if WebGL is unavailable. The Lumi dashboard uses a compiled React bundle and local assets. Google Fonts loads over the network and the site falls back to local fonts.

Run `python -m http.server 4173` from the repository root and open `http://localhost:4173/`. The demo is at `/demo/`.
