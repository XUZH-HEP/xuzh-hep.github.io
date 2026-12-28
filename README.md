# README

This is my personal website, built with [al-folio](https://github.com/alshedivat/al-folio) and published at https://xuzh-hep.github.io.

## Where things are

| To change | Edit |
| --- | --- |
| Bio | `_pages/about.md`; `**phrase**` highlights a key phrase, and `{% paper KEY %}` prints a number linked to a paper in the list below, where `KEY` is its key in `papers.bib` |
| Photo, position, affiliation | `_data/sidebar.yml` (photo goes in `assets/img/prof_pic.jpg`) |
| Papers | `_bibliography/papers.bib` |
| Talks | `_data/talks.yml` (slides go in `assets/pdf/talks/`) |
| CV | save it as `assets/pdf/cv.pdf`, then delete the `published: false` line in `_pages/cv.md` |
| Email and profile links | `_data/socials.yml` |
| Co-author links | `_data/coauthors.yml` |
| Your name in author lists ("Z.X.") | `short_name` in `_config.yml` |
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

The sidebar is a starry sky in curved space. It uses the upper half-plane model of hyperbolic space, with the conformal boundary along the edge that touches the page. The arcs are geodesics that cut the space into right-angled pentagons, as in the {5,4} tiling of the holographic pentagon code, but random and slowly fluctuating ones. All crossings stay at right angles. The coloured gas is a sum of scale-invariant modes (1 + kz) exp(-kz) cos(kx + phase). Everything moves by a dilation: wavelengths stretch, the stars are carried apart, old arcs are inflated away, and new short modes and small arcs appear at the boundary.

The animation is light: it runs in a background thread where the browser allows it, the gas is drawn once a second and the arcs are computed twice a second, and the graphics chip moves both in between. Nothing is drawn while the artwork is out of view or paused, or on a device that cannot keep up.

The sidebar keeps its night colours in both themes (the `night` mixin in `_sass/_site.scss`).

| To change | Edit |
| --- | --- |
| Colours, font sizes, spacing | `_sass/_site.scss` (colours are at the top) |
| Colour of the tags (arXiv, JHEP, Pheno) | `_data/venues.yml` |
| Fonts and their thickness | `--font-…` and `--weight-…` at the top of `_sass/_site.scss`; a new font also goes in `google_fonts` in `_config.yml` |
| Animation | in `assets/js/bulk.js`: `SECONDS_PER_EFOLD` for the speed, `SPREAD` for how irregular the grid is, `WOBBLE` for how much it fluctuates (together at most 1), `CAP` for the largest distortion |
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

## License

The code of this site is released under the MIT License (`LICENSE`). The license covers only the code. It does not cover personal content or personally identifiable information, such as my name, contact details, bio, photo, CV, talk slides and blog posts; please do not reuse these without my permission.

The site is built on the al-folio template, which is also MIT licensed (`LICENSE-al-folio`).
