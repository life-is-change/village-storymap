(function () {
  function applyColorOpacity(color, opacity) {
    const factor = Number.isFinite(Number(opacity)) ? Math.max(0, Math.min(1, Number(opacity))) : 1;
    if (factor >= 1 || typeof color !== "string") return color;
    const rgba = color.match(/^rgba?\(\s*(\d+)\s*,\s*(\d+)\s*,\s*(\d+)(?:\s*,\s*([\d.]+))?\s*\)$/i);
    if (rgba) {
      const alpha = (rgba[4] == null ? 1 : Number(rgba[4])) * factor;
      return `rgba(${rgba[1]},${rgba[2]},${rgba[3]},${alpha})`;
    }
    const hex = color.match(/^#([0-9a-f]{6})$/i);
    if (hex) {
      const value = Number.parseInt(hex[1], 16);
      return `rgba(${(value >> 16) & 255},${(value >> 8) & 255},${value & 255},${factor})`;
    }
    return color;
  }

  const buildingStyleCache = new WeakMap();
  const api = {
    getOlFeatureStyle(deps, feature, resolution) {
      if (typeof feature.getRevision !== 'function') {
        return api.buildOlFeatureStyle(deps, feature, resolution);
      }
      const OL = deps.getOL();
      const layerKey = feature.get('layerKey');
      // Road widths and contour text scale depend on exact resolution. Other
      // polygon styles only change at the survey badge visibility threshold.
      const zoomKey = layerKey === 'road' || layerKey === 'contours'
        ? resolution : Number.isFinite(resolution) && resolution > 0.00012;
      const key = JSON.stringify([
        feature.getRevision(), zoomKey, deps.isActiveFeature(feature),
        deps.isHoveredFeature(feature), deps.getSelectedLayersForCurrentSpace().includes('figureGround'),
        feature.get('surveyReviewVisual') || null, deps.getContourLabelsVisible?.() === true
      ]);
      const cached = buildingStyleCache.get(feature);
      if (cached?.key === key && cached.OL === OL) return cached.style;
      const style = api.buildOlFeatureStyle(deps, feature, resolution);
      buildingStyleCache.set(feature, { key, OL, style });
      return style;
    },
    buildOlFeatureStyle(deps, feature, resolution) {
      const OL = deps.getOL();
      if (!OL) return null;

      const { Style, Fill, Stroke, Text } = OL;
      const CircleStyle = OL.CircleStyle || OL.Circle;
      const layerKey = feature.get("layerKey");
      const sourceCode = feature.get("sourceCode");
      const surveyReviewVisual = feature.get("surveyReviewVisual") || {};
      const visualOpacity = Number(surveyReviewVisual.opacity ?? 1);
      const geomType = feature?.getGeometry?.()?.getType?.() || "";
      const isActive = deps.isActiveFeature(feature);
      const isHovered = deps.isHoveredFeature(feature);
      const selectedLayers = deps.getSelectedLayersForCurrentSpace();
      const figureGroundMode = selectedLayers.includes("figureGround");
      const layerRenderZIndex = {
        [deps.VILLAGE_FILL_LAYER_KEY]: 0,
        elevationBands: 5,
        contours: figureGroundMode ? 20 : 110,
        cropland: 70,
        openSpace: 75,
        water: 85,
        road: 100,
        building: 120,
        communityTask: 180
      };
      const featureZIndex = layerRenderZIndex[layerKey] ?? 60;
      const isFarSurveyZoom = Number.isFinite(resolution) && resolution > 0.00012;

      function decorateSurveyStyles(baseStyle, geometry) {
        const geometryState = String(surveyReviewVisual.geometryState || "none");
        const configuredBadges = Array.isArray(surveyReviewVisual.badges) ? surveyReviewVisual.badges : [];
        const badges = isFarSurveyZoom
          ? configuredBadges.filter((badge) => badge?.key === "issue")
          : configuredBadges;
        if (geometryState === "none" && !badges.length && !surveyReviewVisual.lockEditorName) return baseStyle;

        const styles = [baseStyle];
        if (!isActive && geometryState !== "none") {
          const outline = {
            pending: { color: "rgba(100,116,139,0.62)", width: 1.15, lineDash: [4, 4] },
            reviewed: { color: "rgba(46,125,50,0.58)", width: 1.15, lineDash: undefined },
            editing: { color: "rgba(37,99,235,0.72)", width: 1.55, lineDash: [5, 3] }
          }[geometryState];
          if (outline) {
            styles.push(new Style({
              zIndex: featureZIndex + 2,
              geometry: geometry || undefined,
              stroke: new Stroke(outline)
            }));
          }
        }

        const labels = badges.map((badge) => String(badge?.label || "")).filter(Boolean);
        if (surveyReviewVisual.lockEditorName && !isFarSurveyZoom) labels.unshift("🔒");
        if (labels.length && typeof Text === "function") {
          styles.push(new Style({
            zIndex: featureZIndex + 3,
            text: new Text({
              text: labels.join("  "),
              font: "600 10px 'Microsoft YaHei', 'PingFang SC', sans-serif",
              offsetY: -11,
              fill: new Fill({ color: badges.some((badge) => badge?.key === "issue") ? "rgba(176,32,32,0.86)" : "rgba(36,58,48,0.72)" }),
              stroke: new Stroke({ color: "rgba(255,255,255,0.9)", width: 2 }),
              overflow: true
            })
          }));
        }
        return styles;
      }

      let fill = "rgba(160,160,160,0.25)";
      let stroke = "rgba(90,90,90,0.95)";
      let strokeWidth = 2;
      let strokeLineDash = undefined;

      if (layerKey === "communityTask") {
        const taskRow = feature.get("taskRow") || {};
        const status = taskRow.status || "pending";
        const category = taskRow.category || "garbage";
        let color;
        if (status === "pending") {
          const categoryColors = {
            garbage: "#c64040",
            road_damage: "#ef6c00",
            drainage_issue: "#2196f3",
            safety_hazard: "#7b1fa2",
            public_space_need: "#2e7d32"
          };
          color = globalThis.CommunityProblemTypes?.meta(category).color || categoryColors[category] || "#607d8b";
        } else if (status === "resolved" || status === "verified") {
          color = "#0ea5e9";
        } else if (status === "archived") {
          color = "#64748b";
        } else if (status === "rejected") {
          color = "#ef4444";
        } else {
          color = "#f59e0b";
        }
        if (typeof CircleStyle !== "function") {
          return new Style({
            zIndex: featureZIndex,
            stroke: new Stroke({ color, width: isActive ? 3 : 2 }),
            fill: new Fill({ color: `${color}66` })
          });
        }

        return new Style({
          zIndex: featureZIndex,
          image: new CircleStyle({
            radius: isActive ? 12 : (isHovered ? 8 : 7),
            fill: new Fill({ color: `${color}cc` }),
            stroke: new Stroke({ color: isActive ? "#ffffff" : "#ffffff", width: isActive ? 3 : 2 })
          })
        });
      }

      if (layerKey === deps.VILLAGE_FILL_LAYER_KEY) {
        return new Style({
          zIndex: featureZIndex,
          fill: new Fill({ color: deps.VILLAGE_FILL_COLOR }),
          stroke: new Stroke({ color: "rgba(0,0,0,0)", width: 0 })
        });
      }

      if (layerKey === "elevationBands") {
        const pickNumber = (...vals) => {
          for (const v of vals) {
            const n = Number(v);
            if (Number.isFinite(n)) return n;
          }
          return NaN;
        };
        const elevMin = pickNumber(
          feature.get("ELEV_MIN"),
          feature.get("elev_min"),
          feature.get("MIN"),
          feature.get("min"),
          feature.get("value")
        );

        let fillColor = "rgba(225, 231, 222, 0.90)";
        if (Number.isFinite(elevMin)) {
          if (elevMin < 80) fillColor = "rgba(225, 231, 222, 0.90)";
          else if (elevMin < 100) fillColor = "rgba(191, 217, 186, 0.90)";
          else if (elevMin < 120) fillColor = "rgba(133, 199, 130, 0.90)";
          else if (elevMin < 140) fillColor = "rgba(62, 163, 84, 0.90)";
          else fillColor = "rgba(0, 104, 45, 0.92)";
        }

        return new Style({
          zIndex: featureZIndex,
          fill: new Fill({ color: fillColor }),
          stroke: new Stroke({ color: "rgba(0,0,0,0)", width: 0 })
        });
      }

      const contourValueRaw = window.ContourUtilsModule.resolveContourValue(feature);
      const contourValueNum = Number(contourValueRaw);
      const contourLabel = Number.isFinite(contourValueNum)
        ? String(Math.round(contourValueNum * 10) / 10)
        : (contourValueRaw != null ? String(contourValueRaw) : "");

      if (figureGroundMode) {
        if (layerKey === "building") {
          fill = "#000000";
          stroke = "#000000";
          strokeWidth = 1.2;
        } else if (layerKey === "road") {
          fill = "#9a9a9a";
          stroke = "#9a9a9a";
          strokeWidth = geomType.includes("Line") ? deps.getRoadDisplayStrokeWidth(feature, resolution) : 1.2;
        } else if (layerKey === "water") {
          fill = "#4a90ff";
          stroke = "#4a90ff";
          strokeWidth = 1.2;
        } else if (layerKey === "contours") {
          fill = "rgba(0,0,0,0)";
          stroke = "rgba(128, 136, 126, 0.38)";
          strokeWidth = 0.9;
          strokeLineDash = [3, 3];
        }
      } else {
        if (layerKey === "building") {
          fill = "rgba(255,70,70,0.30)";
          stroke = "rgba(210,50,50,0.95)";
        } else if (layerKey === "road") {
          fill = geomType.includes("Line") ? "rgba(0,0,0,0)" : "rgba(154,154,154,0.90)";
          stroke = "rgba(140,140,140,0.96)";
          strokeWidth = geomType.includes("Line") ? deps.getRoadDisplayStrokeWidth(feature, resolution) : 2.6;
        } else if (layerKey === "cropland") {
          fill = "rgba(186, 206, 76, 0.28)";
          stroke = "rgba(124, 146, 39, 0.95)";
          strokeWidth = 1.6;
          strokeLineDash = [6, 4];
        } else if (layerKey === "openSpace") {
          fill = "rgba(255, 193, 79, 0.30)";
          stroke = "rgba(230, 138, 0, 0.95)";
          strokeWidth = 1.8;
        } else if (layerKey === "water") {
          fill = "rgba(74, 144, 255, 0.90)";
          stroke = "rgba(74, 144, 255, 0.96)";
          strokeWidth = 1.2;
        } else if (layerKey === "contours") {
          fill = "rgba(0,0,0,0)";
          stroke = "#753a18";
          strokeWidth = 1.45;
        }
      }

      if (!figureGroundMode && layerKey === "road" && geomType.includes("Line")) {
        const baseWidth = deps.getRoadDisplayStrokeWidth(feature, resolution);
        const smoothGeometry = deps.getSmoothedRoadLineGeometry(feature);
        let strokeColor = "rgba(154,154,154,0.96)";
        let strokeWidthRoad = Math.max(1.8, baseWidth);

        if (isActive) {
          strokeColor = "#1565c0";
          strokeWidthRoad = Math.max(2.4, baseWidth + 0.9);
        } else if (isHovered) {
          strokeColor = "#1e88e5";
          strokeWidthRoad = Math.max(2.2, baseWidth + 0.5);
        }
        strokeColor = applyColorOpacity(strokeColor, visualOpacity);

        return decorateSurveyStyles(new Style({
          zIndex: featureZIndex,
          geometry: smoothGeometry || undefined,
          stroke: new Stroke({
            color: strokeColor,
            width: strokeWidthRoad,
            lineCap: "round",
            lineJoin: "round"
          })
        }), smoothGeometry);
      }

      if (isActive) {
        fill = "rgba(33,150,243,0.35)";
        stroke = "#1565c0";
        strokeWidth = 3.5;
      } else if (isHovered) {
        fill = "rgba(33,150,243,0.18)";
        stroke = "#42a5f5";
        strokeWidth = 2.8;
      }

      fill = applyColorOpacity(fill, visualOpacity);
      stroke = applyColorOpacity(stroke, visualOpacity);

      const baseStyle = new Style({
        zIndex: featureZIndex,
        fill: new Fill({ color: fill }),
        stroke: new Stroke({
          color: stroke,
          width: strokeWidth,
          lineDash: strokeLineDash
        }),
        text:
          layerKey === "contours" &&
          (figureGroundMode || deps.getContourLabelsVisible()) &&
          contourLabel &&
          typeof Text === "function" &&
          Number.isFinite(resolution) &&
          resolution <= 0.000075
            ? new Text({
                text: contourLabel,
                font: "600 11px 'Microsoft YaHei', 'PingFang SC', sans-serif",
                fill: new Fill({ color: "#61331a" }),
                stroke: new Stroke({ color: "#fffaf0", width: 3 }),
                overflow: true,
                placement: "line",
                repeat: 520
              })
            : undefined
      });
      const styled = decorateSurveyStyles(baseStyle);
      if (layerKey !== "contours" || figureGroundMode) return styled;
      const halo = new Style({
        zIndex: featureZIndex - 1,
        stroke: new Stroke({
          color: applyColorOpacity("#fff5db", visualOpacity),
          width: strokeWidth + 1.8
        })
      });
      return [halo].concat(styled);
    }
  };

  window.MapStyleModule = api;
})();
