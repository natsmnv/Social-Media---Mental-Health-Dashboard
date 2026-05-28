const selectedColor = "#7c3aed";
const mutedColor = "#cbd5e1";
const baseColor = "lightblue";
const impactOrder = ["Positive", "Neutral", "Negative"];
const binSize = 0.8;

let rows = [];
let currentSelection = [];

let chartData = {};

async function loadData() {
  const response = await fetch(
    new URL("./data/social_media_impact_on_life.csv", import.meta.url),
  );

  if (!response.ok) {
    throw new Error(`Failed to load CSV: ${response.status}`);
  }

  const csvText = await response.text();

  const parsedData = Papa.parse(csvText, {
    header: true,
    dynamicTyping: true,
    skipEmptyLines: true,
  });

  rows = parsedData.data.filter(
    (row) =>
      typeof row.Avg_Daily_Usage_Hours === "number" &&
      typeof row.Mental_Health_Score === "number" &&
      typeof row.Sleep_Hours_Per_Night === "number" &&
      typeof row.Age === "number",
  );

  initChartData();
  createDashboard();
}

function initChartData() {
  chartData = {
    ids: rows.map((_, i) => i),
    usage: rows.map((r) => r.Avg_Daily_Usage_Hours),
    mental: rows.map((r) => r.Mental_Health_Score),
    sleep: rows.map((r) => r.Sleep_Hours_Per_Night),
    platform: rows.map((r) => r.Most_Used_Platform),
    impact: rows.map((r) => r.Overall_Impact),
    level: rows.map((r) => r.Academic_Level),
  };

  chartData.platformNames = [...new Set(chartData.platform)].sort();

  chartData.platformCounts = chartData.platformNames.map(
    (name) => chartData.platform.filter((p) => p === name).length,
  );
}

function createDashboard() {
  renderScatter();
  renderHistogram();
  renderBar();
  renderBox();
  bindInteractions();
}

function applyJitter(values, amount) {
  return values.map((value) => value + (Math.random() - 0.5) * amount);
}

function renderScatter() {
  const div = document.getElementById("scatter");

  const densityTrace = {
    x: chartData.usage,
    y: chartData.mental,
    type: "histogram2dcontour",
    colorscale: "Blues",
    contours: {
      coloring: "heatmap",
    },
    hoverinfo: "skip",
    showscale: false,
    ncontours: 18,
    opacity: 0.55,
  };

  const scatterX = applyJitter(chartData.usage, 0.3);
  const scatterY = applyJitter(chartData.mental, 0.25);

  const trace = {
    x: scatterX,
    y: scatterY,
    mode: "markers",
    type: "scatter",
    customdata: chartData.ids,
    text: chartData.ids.map(
      (i) =>
        `Platform: ${chartData.platform[i]}<br>` +
        `Impact: ${chartData.impact[i]}<br>` +
        `Sleep: ${chartData.sleep[i]}h`,
    ),
    marker: {
      color: chartData.mental,
      colorscale: "Viridis",
      size: chartData.sleep.map((s) => 6 + (s - 6) * 0.4),
      opacity: 0.45,
      line: { width: 0.8, color: "#1e293b" },
      colorbar: { title: "Mental Score" },
    },
    hovertemplate:
      "%{text}<br>" + "Usage: %{x}h<br>" + "Mental: %{y}<extra></extra>",
  };

  const layout = {
    title: "Social Media Usage vs Mental Wellbeing",
    dragmode: "lasso",
    xaxis: {
      title: "Daily Social Media Usage (hours per day)",
    },
    yaxis: {
      title: "Mental Wellbeing Score (higher = better)",
    },
    transition: { duration: 400 },
  };

  Plotly.react(div, [densityTrace, trace], layout, { responsive: true });

  div.on("plotly_selected", (e) => {
    const ids = e?.points?.map((p) => p.customdata);
    updateSelection(ids || []);
  });
}

function renderHistogram() {
  const div = document.getElementById("histogram");

  const trace = {
    x: chartData.usage,
    type: "histogram",
    marker: {
      color: baseColor,
      line: {
        color: "#000",
        width: 1,
      },
    },
    nbinsx: 12,
  };

  const layout = {
    title: "Distribution of Daily Social Media Usage",
    xaxis: {
      title: "Daily Social Media Usage (hours per day)",
    },

    yaxis: {
      title: "Number of Students",
    },
    transition: { duration: 400 },
  };

  Plotly.react(div, [trace], layout);
}

function renderBar() {
  const div = document.getElementById("bar");

  const trace = {
    x: chartData.platformNames,
    y: chartData.platformCounts,
    type: "bar",
    marker: { color: baseColor },
  };

  const layout = {
    title: "Most Popular Social Media Platforms",
    xaxis: {
      title: "Social Media Platform",
    },

    yaxis: {
      title: "Number of Students",
    },
    transition: { duration: 400 },
  };

  Plotly.react(div, [trace], layout);
}

function renderBox() {
  const div = document.getElementById("box");

  const traces = impactOrder.map((type) => ({
    y: chartData.impact
      .map((v, i) => (v === type ? chartData.sleep[i] : null))
      .filter((v) => v !== null),
    type: "box",
    name: type,
  }));

  const layout = {
    title: "Sleep Duration by Perceived Social Media Impact",
    xaxis: {
      title: "Perceived Impact of Social Media",
    },

    yaxis: {
      title: "Sleep Duration (hours per night)",
    },
    transition: { duration: 400 },
  };

  Plotly.react(div, traces, layout);
}

function bindInteractions() {
  const scatter = document.getElementById("scatter");
  const histogram = document.getElementById("histogram");
  const bar = document.getElementById("bar");
  const box = document.getElementById("box");

  histogram.on("plotly_click", (e) => {
    const x = e.points[0].x;
    const min = x - binSize / 2;
    const max = x + binSize / 2;
    const ids = chartData.ids.filter(
      (i) => chartData.usage[i] >= min && chartData.usage[i] < max,
    );
    updateSelection(ids);
  });

  bar.on("plotly_click", (e) => {
    const platform = e.points[0].x;
    const ids = chartData.ids.filter((i) => chartData.platform[i] === platform);
    updateSelection(ids);
  });

  box.on("plotly_click", (e) => {
    const impact = e.points[0].data.name;
    const ids = chartData.ids.filter((i) => chartData.impact[i] === impact);
    updateSelection(ids);
  });

  [scatter, histogram, bar, box].forEach((div) => {
    div.on("plotly_doubleclick", () => updateSelection([]));
  });
}

function updateSelection(ids = []) {
  currentSelection = [...new Set(ids)];

  const selectedSet = new Set(currentSelection);

  const colorArray = chartData.ids.map((i) =>
    selectedSet.size === 0
      ? baseColor
      : selectedSet.has(i)
        ? selectedColor
        : mutedColor,
  );

  const sizeArray = chartData.ids.map((i) =>
    selectedSet.size === 0 ? 8 : selectedSet.has(i) ? 14 : 6,
  );

  Plotly.restyle("scatter", {
    "marker.color": [colorArray],
    "marker.size": [sizeArray],
  }, [1]);

  const selectedUsage = currentSelection.map((i) => chartData.usage[i]);

  Plotly.restyle("histogram", {
    x: [selectedUsage.length ? selectedUsage : chartData.usage],
  });

  const selectedPlatforms = {};
  currentSelection.forEach((i) => {
    const p = chartData.platform[i];
    selectedPlatforms[p] = (selectedPlatforms[p] || 0) + 1;
  });

  const barY = currentSelection.length
    ? chartData.platformNames.map((p) => selectedPlatforms[p] || 0)
    : chartData.platformCounts;

  Plotly.restyle("bar", {
    y: [barY],
  });

  const boxY = impactOrder.map((type) =>
    (currentSelection.length ? currentSelection : chartData.ids)
      .filter((i) => chartData.impact[i] === type)
      .map((i) => chartData.sleep[i]),
  );

  Plotly.restyle(
    "box",
    {
      y: [boxY[0], boxY[1], boxY[2]],
    },
    [0, 1, 2],
  );
}

loadData();
