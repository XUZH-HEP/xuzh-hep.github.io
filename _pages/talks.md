---
layout: page
permalink: /talks/
title: talks
nav: true
nav_order: 2
---

<!-- The talks themselves are listed in _data/talks.yml -->

<div class="publications">
{% assign talks_by_year = site.data.talks | group_by_exp: "talk", "talk.date | date: '%Y'" | sort: "name" | reverse %}
{% for year in talks_by_year %}
<h2 class="bibliography">{{ year.name }}</h2>
<ol class="bibliography">
{% assign talks = year.items | sort: "date" | reverse %}
{% for talk in talks %}
<li>
<div class="row">
<div class="col col-sm-2 abbr">
{% if talk.abbr %}{% assign venue = site.data.venues[talk.abbr] %}
<abbr class="badge rounded w-100"{% if venue.color %} style="background-color:{{ venue.color }}"{% endif %}>{% if venue.url %}<a href="{{ venue.url }}">{{ talk.abbr }}</a>{% else %}{{ talk.abbr }}{% endif %}</abbr>
{% endif %}
</div>
<div class="col-sm-8">
<div class="title">{{ talk.title }}</div>
<div class="periodical"><em>{{ talk.event }}</em>, {{ talk.location }}</div>
<div class="periodical">{{ talk.date | date: "%B %-d, %Y" }}{% if talk.type %} · {{ talk.type }}{% endif %}</div>
<div class="links">
{% if talk.slides %}<a href="{{ talk.slides | relative_url }}" class="btn btn-sm z-depth-0" role="button">Slides</a>{% endif %}
{% if talk.event_url %}<a href="{{ talk.event_url }}" class="btn btn-sm z-depth-0" role="button">Indico</a>{% endif %}
{% if talk.arxiv %}<a href="https://arxiv.org/abs/{{ talk.arxiv }}" class="btn btn-sm z-depth-0" role="button">arXiv</a>{% endif %}
</div>
</div>
</div>
</li>
{% endfor %}
</ol>
{% endfor %}
</div>
