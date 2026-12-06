---
layout: default
title: Bierdeckel-Flip
permalink: /bierdeckel/
---
<link rel="stylesheet" href="{{ '/assets/css/bierdeckel.css' | relative_url }}">

<section class="wrap section">
  <h1 class="sr-only">Bierdeckel-Flip</h1>
  <div id="bd-box" data-logo="{{ '/images/logo.png' | relative_url }}">
    <canvas id="bd-canvas" width="800" height="400" aria-label="Spielfeld von Bierdeckel-Flip"></canvas>
    <div id="bd-ui">
      <div id="bd-attempts-pill" class="bd-pill">
        <span class="bd-lab">Versuche</span>
        <span id="bd-attempts"></span>
      </div>
      <div id="bd-dolde-pill" class="bd-pill">
        <svg class="bd-dolde-ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2C18 6 20 14 12 22 4 14 6 6 12 2z" fill="#8FB36A" stroke="#4F6B3A" stroke-width="1.6" stroke-linejoin="round"/><path d="M7 9q5 3 10 0M6.5 13q5.5 3.5 11 0M8 17q4 3 8 0" fill="none" stroke="#4F6B3A" stroke-width="1.3" stroke-linecap="round"/></svg>
        <span><span class="bd-lab" style="display:block">Grüne Dolde</span><span class="bd-dolde-title">Hopfengenuss gratis</span></span>
      </div>
      <div id="bd-meter" class="bd-meter" hidden>
        <div class="bd-meter-top bd-lab"><span id="bd-meter-label">Kraft</span><span>Tippen zum Flippen</span></div>
        <div id="bd-bar" class="bd-bar"><div id="bd-fill" class="bd-fill"></div><div id="bd-zones" class="bd-zones"></div><div id="bd-marker" class="bd-marker"></div></div>
      </div>
      <div id="bd-card">
        <h2 id="bd-card-title">Bierdeckel-Flip</h2>
        <p id="bd-card-text"></p>
        <button id="bd-card-btn" class="btn btn--amber" type="button">Start</button>
      </div>
    </div>
  </div>
  <p class="bd-hint">Leertaste oder Tippen zum Flippen</p>
</section>

<script src="{{ '/assets/js/bierdeckel.js' | relative_url }}"></script>
