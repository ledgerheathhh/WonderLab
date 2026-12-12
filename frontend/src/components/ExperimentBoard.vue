<script setup lang="ts">
import { computed } from "vue";
import { interpolate, type Experiment } from "../types";
import { t } from "../i18n";

const props = defineProps<{ scene: Experiment }>();
const value = defineModel<number>({ required: true });
const fmt = (n: number) =>
  n.toLocaleString(undefined, { maximumFractionDigits: 2 });
const result = computed(() => interpolate(props.scene.points, value.value));
const geometry = computed(() => {
  const scene = props.scene,
    ys = scene.points.map((p) => p.y),
    low = Math.min(0, ...ys),
    high = Math.max(...ys),
    span = high - low || 1;
  const x = (n: number) =>
    38 + ((n - scene.min) / (scene.max - scene.min)) * 504;
  const y = (n: number) => 212 - ((n - low) / span) * 172;
  return {
    toX: x,
    toY: y,
    line: scene.points.map((p) => `${x(p.x)},${y(p.y)}`).join(" "),
    x: x(value.value),
    y: y(result.value),
  };
});
</script>
<template>
  <div class="experiment-board">
    <div class="result-row">
      <span>{{ scene.result_label }}</span
      ><strong
        >{{ fmt(result) }} <small>{{ scene.result_unit }}</small></strong
      ><span class="live-pill"><span />{{ t("实时变化", "LIVE") }}</span>
    </div>
    <svg
      class="chart"
      viewBox="0 0 580 250"
      role="img"
      :aria-label="`${scene.variable} / ${scene.result_label}`"
    >
      <defs>
        <linearGradient id="area" x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stop-color="#258966" stop-opacity=".17" />
          <stop offset="100%" stop-color="#258966" stop-opacity="0" />
        </linearGradient>
      </defs>
      <line
        v-for="y in [40, 83, 126, 169, 212]"
        :key="y"
        x1="38"
        :y1="y"
        x2="542"
        :y2="y"
        stroke="#dce7df"
        stroke-dasharray="4 5"
      />
      <polygon :points="`38,212 ${geometry.line} 542,212`" fill="url(#area)" />
      <polyline
        :points="geometry.line"
        fill="none"
        stroke="#258966"
        stroke-width="3"
        stroke-linejoin="round"
      />
      <line
        :x1="geometry.x"
        y1="30"
        :x2="geometry.x"
        y2="212"
        stroke="#258966"
        stroke-dasharray="4 4"
        opacity=".5"
      />
      <circle
        v-for="x in scene.inquiry"
        :key="x"
        :cx="geometry.toX(x)"
        :cy="geometry.toY(interpolate(scene.points, x))"
        r="4"
        fill="#258966"
      />
      <circle
        :cx="geometry.x"
        :cy="geometry.y"
        r="7"
        fill="#258966"
        stroke="white"
        stroke-width="3"
      />
      <text x="38" y="239">{{ scene.min }} {{ scene.unit }}</text>
      <text x="542" y="239" text-anchor="end">
        {{ scene.max }} {{ scene.unit }}
      </text>
    </svg>
    <div class="slider-label">
      <label for="parameter">{{ scene.variable }}</label
      ><strong>{{ fmt(value) }} {{ scene.unit }}</strong>
    </div>
    <input
      id="parameter"
      v-model.number="value"
      type="range"
      :min="scene.min"
      :max="scene.max"
      :step="scene.step"
    />
    <p class="small muted">
      {{
        t(
          "基于预设数据点进行线性插值，适用范围见知识解释。",
          "Linear interpolation between preset data points. See the explanation for model limits.",
        )
      }}
    </p>
  </div>
</template>
