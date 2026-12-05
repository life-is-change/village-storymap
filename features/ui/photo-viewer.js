(() => {
  const panel = document.getElementById("infoPanel");
  const dialog = document.getElementById("photoViewer");
  const stage = dialog.querySelector(".photo-viewer-stage");
  const surface = dialog.querySelector(".photo-viewer-surface");
  const image = dialog.querySelector(".photo-viewer-image");
  const error = dialog.querySelector("[data-photo-viewer-error]");
  const zoomIn = dialog.querySelector("[data-photo-viewer-in]");
  const zoomOut = dialog.querySelector("[data-photo-viewer-out]");
  const reset = dialog.querySelector("[data-photo-viewer-reset]");
  const zoomStep = 1.25;
  const maxZoom = 5;
  let zoom = 1;
  let drag = null;

  function render() {
    const loaded = image.naturalWidth > 0 && !image.hidden;
    if (loaded) {
      const fit = Math.min(1, stage.clientWidth / image.naturalWidth, stage.clientHeight / image.naturalHeight);
      image.style.width = `${image.naturalWidth * fit * zoom}px`;
      image.style.height = `${image.naturalHeight * fit * zoom}px`;
    }
    zoomIn.disabled = !loaded || zoom >= maxZoom;
    zoomOut.disabled = reset.disabled = !loaded || zoom <= 1;
    reset.textContent = `${Math.round(zoom * 100)}%`;
    stage.classList.toggle("is-zoomed", zoom > 1);
  }

  function setZoom(value, cursor) {
    if (!image.naturalWidth || image.hidden) return;
    const target = Math.min(maxZoom, Math.max(1, value));
    if (target === zoom) return;
    const before = image.getBoundingClientRect();
    const viewport = stage.getBoundingClientRect();
    const x = cursor?.clientX ?? viewport.left + viewport.width / 2;
    const y = cursor?.clientY ?? viewport.top + viewport.height / 2;
    zoom = target;
    render();
    if (zoom === 1) {
      stage.scrollTo(0, 0);
      return;
    }
    const after = image.getBoundingClientRect();
    stage.scrollLeft += after.left + (x - before.left) * after.width / before.width - x;
    stage.scrollTop += after.top + (y - before.top) * after.height / before.height - y;
  }

  panel.addEventListener("click", event => {
    const thumbnail = event.target.closest("[data-photo-preview]")?.querySelector("img");
    if (!thumbnail?.naturalWidth || dialog.open) return;
    zoom = 1;
    error.hidden = true;
    image.hidden = false;
    image.style.width = image.style.height = "";
    image.alt = thumbnail.alt;
    image.src = thumbnail.currentSrc || thumbnail.src;
    dialog.showModal();
    stage.scrollTo(0, 0);
    render();
  });

  image.addEventListener("load", render);
  image.addEventListener("error", () => {
    if (!dialog.open) return;
    image.hidden = true;
    error.hidden = false;
    render();
  });
  new ResizeObserver(() => { if (dialog.open) render(); }).observe(stage);

  zoomIn.addEventListener("click", () => setZoom(zoom * zoomStep));
  zoomOut.addEventListener("click", () => setZoom(zoom / zoomStep));
  reset.addEventListener("click", () => setZoom(1));
  dialog.querySelector("[data-photo-viewer-close]").addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", event => {
    if (event.target === dialog || event.target === surface) dialog.close();
  });
  dialog.addEventListener("keydown", event => {
    event.stopPropagation();
    if (event.key === "+" || event.key === "=") setZoom(zoom * zoomStep);
    if (event.key === "-") setZoom(zoom / zoomStep);
    if (event.key === "0") setZoom(1);
  });
  dialog.addEventListener("close", () => {
    image.removeAttribute("src");
    drag = null;
    stage.classList.remove("is-panning");
  });

  stage.addEventListener("wheel", event => {
    event.preventDefault();
    if (event.deltaY) setZoom(zoom * (event.deltaY < 0 ? zoomStep : 1 / zoomStep), event);
  }, { passive: false });

  stage.addEventListener("pointerdown", event => {
    if (event.target !== image || event.pointerType === "touch" || event.button !== 0 || zoom <= 1) return;
    event.preventDefault();
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY, left: stage.scrollLeft, top: stage.scrollTop };
    stage.setPointerCapture(event.pointerId);
    stage.classList.add("is-panning");
  });
  stage.addEventListener("pointermove", event => {
    if (event.pointerId !== drag?.id) return;
    stage.scrollTo(drag.left + drag.x - event.clientX, drag.top + drag.y - event.clientY);
  });
  stage.addEventListener("lostpointercapture", () => {
    drag = null;
    stage.classList.remove("is-panning");
  });
})();
