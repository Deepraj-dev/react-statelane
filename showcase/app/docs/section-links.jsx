"use client";

import { useEffect, useRef, useState } from "react";

export function SectionLinks({ links, trackScroll = false }) {
  const [active, setActive] = useState(links[0]?.id);
  const listRef = useRef(null);
  const indicatorRef = useRef(null);

  useEffect(() => {
    if (!trackScroll) return;

    const list = listRef.current;
    const indicator = indicatorRef.current;
    const entries = [...list.querySelectorAll("a")].flatMap((link, index) => {
      const heading = document.getElementById(links[index].id);
      return heading ? [{ heading, link }] : [];
    });
    if (entries.length === 0) return;
    const article = document.getElementById("main");
    const page = document.scrollingElement ?? document.documentElement;
    let frame = 0;
    let needsMeasure = true;
    let positions = [];
    let headingGap = 0;
    let activationOffset = 0;
    let viewportHeight = 0;
    let scrollEnd = 0;
    let current;
    let jump;
    const scrollKeys = new Set(["ArrowUp", "ArrowDown", "PageUp", "PageDown", "Home", "End", " "]);

    function measure(scrollY) {
      const scrollPadding = Number.parseFloat(getComputedStyle(page).scrollPaddingBlockStart) || 0;
      const scrollMargin = Number.parseFloat(getComputedStyle(entries[0].heading).scrollMarginBlockStart) || 0;
      headingGap = scrollPadding + scrollMargin;
      activationOffset = headingGap + 12;
      viewportHeight = page.clientHeight;
      scrollEnd = page.scrollHeight - viewportHeight;
      positions = entries.map(({ heading, link }) => ({
        heading,
        id: heading.id,
        anchor: link.hash,
        top: heading.getBoundingClientRect().top + scrollY,
        offset: link.offsetTop,
        height: link.offsetHeight,
      }));
    }

    function highlight(next) {
      if (next === current) return;
      indicator.style.transform = `translate3d(0, ${next.offset}px, 0)`;
      indicator.style.height = `${next.height}px`;
      list.dataset.positioned = "";
      if (next.id !== current?.id) setActive(next.id);
      current = next;
    }

    function targetTop(position) {
      return Math.max(0, Math.min(scrollEnd, position.top - headingGap));
    }

    function update(time) {
      frame = 0;
      const scrollY = window.scrollY;
      // Only measure layout when the page or the sidebar changes size.
      if (needsMeasure) {
        measure(scrollY);
        needsMeasure = false;
      }
      if (jump) {
        const target = positions.find(({ id }) => id === jump.id);
        const progress = Math.min(1, Math.max(0, (time - jump.startedAt) / jump.duration));
        const eased = 1 - (1 - progress) ** 3;
        window.scrollTo({ top: jump.from + (targetTop(target) - jump.from) * eased, behavior: "instant" });
        highlight(target);
        if (progress < 1) {
          schedule();
        } else {
          jump = undefined;
          target.heading.focus({ preventScroll: true });
        }
        return;
      }

      const readingLine = scrollY + activationOffset;
      let next = positions.findLast(({ top }) => top <= readingLine) ?? positions[0];
      if (scrollY > 0 && scrollY >= scrollEnd - 2) {
        const linked = positions.find(({ anchor }) => anchor === window.location.hash);
        next = linked && linked.top > readingLine && linked.top < scrollY + viewportHeight
          ? linked
          : positions.at(-1);
      }
      highlight(next);
    }

    function schedule() {
      if (!frame) frame = window.requestAnimationFrame(update);
    }

    function scheduleMeasure() {
      needsMeasure = true;
      schedule();
    }

    function jumpToSection(event) {
      const link = event.target instanceof Element ? event.target.closest("a") : null;
      if (!link || event.defaultPrevented || event.button !== 0 ||
          event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;

      const from = window.scrollY;
      if (needsMeasure) {
        measure(from);
        needsMeasure = false;
      }
      const target = positions.find(({ anchor }) => anchor === link.hash);
      if (!target) return;

      event.preventDefault();
      if (window.location.hash !== target.anchor) {
        window.history.pushState(null, "", target.anchor);
      }
      highlight(target);
      const top = targetTop(target);
      const distance = Math.abs(top - from);
      if (distance < 2 || window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
        jump = undefined;
        window.scrollTo({ top, behavior: "instant" });
        target.heading.focus({ preventScroll: true });
        return;
      }

      jump = { id: target.id, from, startedAt: performance.now(), duration: Math.min(225, 125 + distance * 0.04) };
      schedule();
    }

    function cancelJump() {
      if (!jump) return;
      jump = undefined;
      schedule();
    }

    function cancelOnScrollKey(event) {
      if (scrollKeys.has(event.key)) cancelJump();
    }

    list.addEventListener("click", jumpToSection);
    window.addEventListener("scroll", schedule, { passive: true });
    window.addEventListener("resize", scheduleMeasure);
    window.addEventListener("hashchange", schedule);
    window.addEventListener("wheel", cancelJump, { passive: true });
    window.addEventListener("touchstart", cancelJump, { passive: true });
    window.addEventListener("keydown", cancelOnScrollKey);
    window.addEventListener("popstate", cancelJump);
    const resize = new ResizeObserver(scheduleMeasure);
    if (article) resize.observe(article);
    resize.observe(list);
    schedule();

    return () => {
      list.removeEventListener("click", jumpToSection);
      window.removeEventListener("scroll", schedule);
      window.removeEventListener("resize", scheduleMeasure);
      window.removeEventListener("hashchange", schedule);
      window.removeEventListener("wheel", cancelJump);
      window.removeEventListener("touchstart", cancelJump);
      window.removeEventListener("keydown", cancelOnScrollKey);
      window.removeEventListener("popstate", cancelJump);
      resize.disconnect();
      window.cancelAnimationFrame(frame);
    };
  }, [links, trackScroll]);

  const items = (
    <ul>{links.map(({ id, title }) => (
      <li key={id}>
        <a href={`#${id}`} aria-current={trackScroll && active === id ? "location" : undefined}>
          {title}
        </a>
      </li>
    ))}</ul>
  );
  if (!trackScroll) return items;

  return (
    <div className="docs-section-list" ref={listRef}>
      <span className="docs-section-indicator" aria-hidden="true" ref={indicatorRef} />
      {items}
    </div>
  );
}
