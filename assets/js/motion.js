/* motion.js — スクロール出現と控えめなパララックス
   html.js はインラインスニペットが付与(IntersectionObserver対応ブラウザのみ)。
   ここでは html.motion-ok を付けてCSSの3秒failsafeを解除する。 */
(function(){
  "use strict";
  var root = document.documentElement;
  root.classList.add("motion-ok");

  var reduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  var targets = document.querySelectorAll(".fx,.fx-pop,.fx-rise,.fx-draw");

  if(reduced || !("IntersectionObserver" in window)){
    targets.forEach(function(el){ el.classList.add("in"); });
    return;
  }

  /* .fx-rise は overflow:hidden の親に完全クリップされ自身の交差が0のままになる。
     監視は可視の親(h1)で行い、発火時に中の .fx-rise へ伝播する */
  function reveal(el){
    el.classList.add("in");
    el.querySelectorAll(".fx-rise").forEach(function(c){ c.classList.add("in"); });
  }
  var io = new IntersectionObserver(function(entries){
    entries.forEach(function(e){
      if(e.isIntersecting){
        reveal(e.target);
        io.unobserve(e.target);
      }
    });
  }, { threshold: .12, rootMargin: "0px 0px -8% 0px" });
  var seen = [];
  targets.forEach(function(el){
    var t = el.classList.contains("fx-rise") ? (el.closest("h1") || el) : el;
    if(seen.indexOf(t) < 0){ seen.push(t); io.observe(t); }
  });

  /* パララックス: data-plx="係数"(transformのみ・rAFで間引き) */
  var plx = Array.prototype.slice.call(document.querySelectorAll("[data-plx]"));
  if(plx.length){
    var ticking = false;
    var onScroll = function(){
      if(ticking) return;
      ticking = true;
      requestAnimationFrame(function(){
        var y = window.scrollY || 0;
        plx.forEach(function(el){
          el.style.transform = "translate3d(0," + (y * parseFloat(el.dataset.plx)).toFixed(1) + "px,0)";
        });
        ticking = false;
      });
    };
    window.addEventListener("scroll", onScroll, { passive: true });
    onScroll();
  }
})();
