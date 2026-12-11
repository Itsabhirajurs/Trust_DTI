(() => {
  const reduceMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  /* ---------- Scroll reveals ---------- */
  const revealTargets = document.querySelectorAll(
    ".section-heading, .provenance-card, .manifest, .about-story, .about-facts, .about-card, " +
      ".pipeline-step, .system-note, .results-chart, .results-note, .prototype-gallery, " +
      ".prototype-copy, .boundary-card, .science-card",
  );
  if ("IntersectionObserver" in window && !reduceMotion) {
    const observer = new IntersectionObserver(
      (entries) => {
        entries.forEach((entry) => {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-shown");
            observer.unobserve(entry.target);
          }
        });
      },
      { threshold: 0.12, rootMargin: "0px 0px -8% 0px" },
    );
    revealTargets.forEach((node, index) => {
      node.style.transitionDelay = `${Math.min(index % 3, 3) * 60}ms`;
      observer.observe(node);
    });
  } else {
    revealTargets.forEach((node) => node.classList.add("is-shown"));
  }

  /* ---------- Evidence graph ---------- */
  const canvas = document.getElementById("evidence-canvas");
  if (!canvas) return;

  const ctx = canvas.getContext("2d");
  const palette = {
    compound: "#6ea7d8",
    protein: "#59b39f",
    disease: "#d8a25c",
    link: "rgba(140, 172, 200,",
  };

  let width = 0;
  let height = 0;
  let dpr = 1;

  const drag = { active: false, lastX: 0, lastY: 0, velX: 0, velY: 0 };
  const rotation = { x: -0.12, y: 0.4 };
  const auto = { x: 0.00028, y: 0.0022 };

  const seeded = (seed) => {
    let s = seed >>> 0;
    return () => {
      s = (s * 1664525 + 1013904223) >>> 0;
      return s / 4294967296;
    };
  };
  const rand = seeded(20261206);

  const clusters = [
    { key: "compound", center: [-1.24, 0.06, 0.12], radius: 0.5, count: 24, color: palette.compound },
    { key: "protein", center: [0, -0.04, 0], radius: 0.54, count: 26, color: palette.protein },
    { key: "disease", center: [1.24, 0.16, -0.1], radius: 0.46, count: 20, color: palette.disease },
  ];

  const nodes = [];
  const edges = [];

  clusters.forEach((cluster, clusterIndex) => {
    for (let i = 0; i < cluster.count; i += 1) {
      const theta = Math.acos(2 * rand() - 1);
      const phi = rand() * Math.PI * 2;
      const radius = cluster.radius * (0.42 + Math.pow(rand(), 0.6) * 0.62);
      nodes.push({
        x: cluster.center[0] + Math.sin(theta) * Math.cos(phi) * radius,
        y: cluster.center[1] + Math.cos(theta) * radius,
        z: cluster.center[2] + Math.sin(theta) * Math.sin(phi) * radius,
        type: cluster.key,
        color: cluster.color,
        size: 1.3 + rand() * 2.1,
        phase: rand() * Math.PI * 2,
        cluster: clusterIndex,
      });
    }
  });

  nodes.forEach((node, i) => {
    const nearest = nodes
      .map((other, j) => ({
        j,
        other,
        d: Math.hypot(node.x - other.x, node.y - other.y, node.z - other.z),
      }))
      .filter((item) => item.j !== i && item.other.cluster === node.cluster)
      .sort((a, b) => a.d - b.d)
      .slice(0, 2);
    nearest.forEach((item) => {
      if (i < item.j) edges.push([i, item.j, 0.16 + rand() * 0.1]);
    });
  });

  const bridges = [
    [4, 30, 0.2],
    [12, 33, 0.18],
    [19, 37, 0.17],
    [7, 42, 0.16],
    [24, 58, 0.17],
    [15, 62, 0.15],
    [28, 55, 0.16],
    [10, 46, 0.14],
  ];
  bridges.forEach(([a, b, alpha]) => {
    if (nodes[a] && nodes[b]) edges.push([a, b, alpha]);
  });

  const resize = () => {
    const rect = canvas.getBoundingClientRect();
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = rect.width;
    height = rect.height;
    canvas.width = Math.max(1, Math.floor(width * dpr));
    canvas.height = Math.max(1, Math.floor(height * dpr));
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };

  const project = (node) => {
    const cosY = Math.cos(rotation.y);
    const sinY = Math.sin(rotation.y);
    const cosX = Math.cos(rotation.x);
    const sinX = Math.sin(rotation.x);

    const x1 = node.x * cosY - node.z * sinY;
    const z1 = node.x * sinY + node.z * cosY;
    const y2 = node.y * cosX - z1 * sinX;
    const z2 = node.y * sinX + z1 * cosX;

    const focal = 3.2;
    const depth = z2 + 3.1;
    const perspective = focal / Math.max(0.7, depth);
    const scale = Math.min(width, height) * 0.3;

    return {
      x: width * 0.5 + x1 * scale * perspective,
      y: height * 0.5 + y2 * scale * perspective,
      depth: z2,
      perspective,
    };
  };

  const drawRing = (radiusX, radiusY, alpha) => {
    ctx.save();
    ctx.translate(width * 0.5, height * 0.5);
    ctx.rotate(rotation.y * 0.4);
    ctx.strokeStyle = `rgba(130, 165, 195, ${alpha})`;
    ctx.lineWidth = 1;
    ctx.beginPath();
    ctx.ellipse(0, 0, radiusX, radiusY, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  };

  const draw = (now) => {
    if (document.hidden) {
      requestAnimationFrame(draw);
      return;
    }
    const t = now * 0.001;

    if (!reduceMotion && !drag.active) {
      rotation.y += auto.y;
      rotation.x += Math.sin(t * 0.22) * 0.00018;
      rotation.x += (0 - rotation.x) * 0.002;
    }

    ctx.clearRect(0, 0, width, height);

    const minDim = Math.min(width, height);
    drawRing(minDim * 0.36, minDim * 0.16, 0.1);
    drawRing(minDim * 0.46, minDim * 0.21, 0.06);

    const projected = nodes.map(project);

    const sortedEdges = edges
      .map((edge) => {
        const p1 = projected[edge[0]];
        const p2 = projected[edge[1]];
        return { edge, p1, p2, depth: (p1.depth + p2.depth) * 0.5 };
      })
      .sort((a, b) => a.depth - b.depth);

    sortedEdges.forEach(({ edge, p1, p2 }) => {
      const [, , alpha] = edge;
      const a = edge[0];
      const b = edge[1];
      const isBridge = nodes[a].cluster !== nodes[b].cluster;
      const depthAlpha = Math.max(0.22, Math.min(1, (p1.perspective + p2.perspective) * 0.6));
      ctx.save();
      if (isBridge) ctx.setLineDash([3, 4]);
      ctx.beginPath();
      ctx.moveTo(p1.x, p1.y);
      ctx.lineTo(p2.x, p2.y);
      ctx.strokeStyle = isBridge
        ? `rgba(216, 162, 92, ${alpha * depthAlpha * 0.9})`
        : `${palette.link} ${alpha * depthAlpha})`;
      ctx.lineWidth = 0.8;
      ctx.stroke();
      ctx.restore();
    });

    projected
      .map((point, index) => ({ point, index }))
      .sort((a, b) => a.point.depth - b.point.depth)
      .forEach(({ point, index }) => {
        const node = nodes[index];
        const pulse = reduceMotion ? 0.5 : 0.5 + Math.sin(t * 1.15 + node.phase) * 0.5;
        const radius = Math.max(1.1, node.size * point.perspective * (0.82 + pulse * 0.2));
        ctx.save();
        ctx.globalAlpha = 0.5 + pulse * 0.4;
        ctx.fillStyle = node.color;
        ctx.beginPath();
        ctx.arc(point.x, point.y, radius, 0, Math.PI * 2);
        ctx.fill();
        ctx.restore();
      });

    requestAnimationFrame(draw);
  };

  const onPointerDown = (event) => {
    drag.active = true;
    drag.lastX = event.clientX;
    drag.lastY = event.clientY;
    drag.velX = 0;
    drag.velY = 0;
    canvas.setPointerCapture(event.pointerId);
  };

  const onPointerMove = (event) => {
    if (!drag.active) return;
    const dx = event.clientX - drag.lastX;
    const dy = event.clientY - drag.lastY;
    drag.lastX = event.clientX;
    drag.lastY = event.clientY;
    drag.velX = dx * 0.005;
    drag.velY = dy * 0.004;
    rotation.y += drag.velX;
    rotation.x = Math.max(-0.7, Math.min(0.7, rotation.x + drag.velY));
  };

  const onPointerUp = (event) => {
    if (!drag.active) return;
    drag.active = false;
    if (canvas.hasPointerCapture?.(event.pointerId)) {
      canvas.releasePointerCapture(event.pointerId);
    }
  };

  canvas.addEventListener("pointerdown", onPointerDown);
  canvas.addEventListener("pointermove", onPointerMove);
  canvas.addEventListener("pointerup", onPointerUp);
  canvas.addEventListener("pointercancel", onPointerUp);
  window.addEventListener("resize", resize);

  resize();
  requestAnimationFrame(draw);
})();

