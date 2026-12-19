
/* -------------------------------------------------------------------
 * 7 day activity chart
 *
 * Draws straight to the canvas already in index.html, with no charting
 * library, so the app stays dependency free and works offline.
 *
 * Colours are read from the CSS custom properties, so the chart follows
 * the light and dark themes without keeping its own palette.
 * ------------------------------------------------------------------- */

const DAY_IN_MS = 24 * 60 * 60 * 1000;

/*
 * Formats a Date as YYYY-MM-DD in the viewer's own timezone.
 * toISOString() cannot be used here: it converts to UTC first, so in
 * Kigali (UTC+2) local midnight falls on the previous UTC day and every
 * record would land in the wrong bucket.
 */
function toLocalDateKey(date){
    const year = date.getFullYear();
    const month = String(date.getMonth() + 1).padStart(2, "0");
    const day = String(date.getDate()).padStart(2, "0");
    return year + "-" + month + "-" + day;
}

function readColour(name, fallback){
    const value = getComputedStyle(document.documentElement).getPropertyValue(name);
    return value && value.trim() ? value.trim() : fallback;
}

/*
 * Builds the last 7 day buckets, oldest first, each with the day's
 * total and a short weekday label.
 */
export function buildWeeklyTotals(records, today){
    let reference;
    if (today instanceof Date){
        reference = new Date(today.getTime());
    } else if (typeof today === "string"){
        // Treat a plain YYYY-MM-DD as a local calendar day, not a UTC instant.
        const parts = today.slice(0, 10).split("-");
        reference = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    } else {
        reference = new Date();
    }
    reference.setHours(0, 0, 0, 0);

    const buckets = [];
    for (let i = 6; i >= 0; i--){
        const day = new Date(reference.getTime() - (i * DAY_IN_MS));
        buckets.push({
            key: toLocalDateKey(day),
            label: day.toLocaleDateString(undefined, { weekday: "short" }),
            total: 0
        });
    }

    const byKey = {};
    for (let i = 0; i < buckets.length; i++){
        byKey[buckets[i].key] = buckets[i];
    }

    for (let i = 0; i < records.length; i++){
        const record = records[i];
        const key = typeof record.date === "string" ? record.date.slice(0, 10) : "";
        const amount = Number(record.amount);
        if (byKey[key] && Number.isFinite(amount)){
            byKey[key].total = byKey[key].total + amount;
        }
    }

    return buckets;
}

export function drawWeeklyChart(records){
    const canvas = document.getElementById("weeklyChart");
    if (!canvas || !canvas.getContext){
        return;
    }

    const buckets = buildWeeklyTotals(records);
    const context = canvas.getContext("2d");

    // Match the canvas bitmap to its displayed size and the screen's pixel
    // density, otherwise the bars look soft on a phone.
    const ratio = window.devicePixelRatio || 1;
    const box = canvas.getBoundingClientRect();
    const width = Math.max(box.width || canvas.width, 240);
    const height = Math.max(box.height || canvas.height, 180);

    canvas.width = Math.round(width * ratio);
    canvas.height = Math.round(height * ratio);
    context.setTransform(ratio, 0, 0, ratio, 0, 0);
    context.clearRect(0, 0, width, height);

    const textColour = readColour("--color-text-muted", "#5b6672");
    const barColour = readColour("--color-primary", "#0b5ed7");
    const gridColour = readColour("--color-border-light", "#e2e7ed");

    const fontStack = "500 11px system-ui, -apple-system, 'Segoe UI', sans-serif";

    let highest = 0;
    for (let i = 0; i < buckets.length; i++){
        if (buckets[i].total > highest){
            highest = buckets[i].total;
        }
    }

    const paddingLeft = 8;
    const paddingRight = 8;
    const paddingTop = 14;
    const labelHeight = 20;
    const plotWidth = width - paddingLeft - paddingRight;
    const plotHeight = height - paddingTop - labelHeight;

    // Baseline is drawn either way, so an empty week still reads as a chart.
    context.strokeStyle = gridColour;
    context.lineWidth = 1;
    context.beginPath();
    context.moveTo(paddingLeft, paddingTop + plotHeight + 0.5);
    context.lineTo(paddingLeft + plotWidth, paddingTop + plotHeight + 0.5);
    context.stroke();

    context.font = fontStack;
    context.textAlign = "center";
    context.textBaseline = "top";

    if (highest <= 0){
        context.fillStyle = textColour;
        context.textBaseline = "middle";
        context.fillText("No spending recorded in the last 7 days", width / 2, paddingTop + (plotHeight / 2));
        canvas.setAttribute("aria-label", "7 day activity chart. No spending recorded in the last 7 days.");
        return;
    }

    const slot = plotWidth / buckets.length;
    const barWidth = Math.min(slot * 0.56, 42);
    const radius = Math.min(5, barWidth / 2);

    for (let i = 0; i < buckets.length; i++){
        const centre = paddingLeft + (slot * i) + (slot / 2);
        const barHeight = Math.max((buckets[i].total / highest) * plotHeight, buckets[i].total > 0 ? 3 : 0);
        const top = paddingTop + plotHeight - barHeight;
        const left = centre - (barWidth / 2);

        if (barHeight > 0){
            context.fillStyle = barColour;
            context.beginPath();
            // roundRect is not in every browser this has to run on
            if (typeof context.roundRect === "function"){
                context.roundRect(left, top, barWidth, barHeight, [radius, radius, 0, 0]);
            } else {
                context.rect(left, top, barWidth, barHeight);
            }
            context.fill();
        }

        context.fillStyle = textColour;
        context.textBaseline = "top";
        context.fillText(buckets[i].label, centre, paddingTop + plotHeight + 6);
    }

    // Screen reader users get the same information as the picture.
    const spoken = buckets.map(function(bucket){
        return bucket.label + " " + Math.round(bucket.total);
    }).join(", ");
    canvas.setAttribute("aria-label", "7 day activity chart, amounts in RWF: " + spoken + ".");
}
