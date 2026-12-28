# README

This is my personal website, built with [al-folio](https://github.com/alshedivat/al-folio) and published at https://xuzh-hep.github.io.

## Where things are

| To change | Edit |
| --- | --- |
| Bio | `_pages/about.md` |
| Photo, position, affiliation | `_data/sidebar.yml` (photo goes in `assets/img/prof_pic.jpg`) |
| Papers | `_bibliography/papers.bib` |
| Talks | `_data/talks.yml` (slides go in `assets/pdf/talks/`) |
| CV | save it as `assets/pdf/cv.pdf`, then delete the `published: false` line in `_pages/cv.md` |
| Email and profile links | `_data/socials.yml` |
| Co-author links | `_data/coauthors.yml` |
| Site-wide settings | `_config.yml` |

## Writing a blog post

1. Delete the `published: false` line in `_pages/blog.md` (first post only).
2. Create `_posts/YYYY-MM-DD-title.md`:

   ```markdown
   ---
   layout: post
   title: My first post
   date: 2027-01-15
   description: One-line summary
   tags: cosmology
   ---

   Inline math looks like $$ f_{\mathrm{NL}} $$.
   ```

## The design

The sidebar is a starry sky in curved space. It uses the upper half-plane model of hyperbolic space, with the conformal boundary along the edge that touches the page. The lines are the {5,4} pentagon tiling of the holographic pentagon code. The coloured gas is a sum of scale-invariant modes (1 + kz) exp(-kz) cos(kx + phase). Everything moves by a dilation: wavelengths stretch, the stars are carried apart, and new short modes appear at the boundary.

The sidebar keeps its night colours in both themes (the `night` mixin in `_sass/_site.scss`).

| To change | Edit |
| --- | --- |
| Colours, font sizes, spacing | `_sass/_site.scss` (colours are at the top) |
| Font | `google_fonts` in `_config.yml` and `font-family` in `_sass/_site.scss` |
| Speed of the animation | `SECONDS_PER_CYCLE` in `assets/js/bulk.js` |
| Still images, for reduced motion or no WebGL | run `saveStills()` in the browser console, then move the two files to `assets/bulk` |
| Sidebar and home page structure | `_includes/header.liquid`, `_layouts/home.liquid` |

## Previewing

In PowerShell, from this folder:

```powershell
wsl bash ./preview.sh
```

Then open http://localhost:4000. The page rebuilds when you save a file; changes to `_config.yml` need a restart.

## Publishing

Pushing to `main` runs `.github/workflows/deploy.yml`, which builds the site into the `gh-pages` branch. INSPIRE citation counts are updated on each build.

The template is MIT licensed; see `LICENSE-al-folio`.
