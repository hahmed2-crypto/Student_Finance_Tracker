
import {state} from "./state.js";
import {highlightText} from "./search.js";
import {drawWeeklyChart} from "./chart.js";


/*
 * One place that turns a number into money, so the dashboard, the budget
 * line and the records table all read the same way. Thousands separators
 * matter here: "1664622.25 RWF" is hard to scan at a glance.
 * RWF is not divided into subunits, so decimals are shown only when the
 * stored amount actually has them.
 */
const moneyFormatter = new Intl.NumberFormat(undefined, {
    minimumFractionDigits: 0,
    maximumFractionDigits: 2
});

export function formatMoney(amount){
    const value = Number(amount);
    if (!Number.isFinite(value)){
        return "0 RWF";
    }
    return moneyFormatter.format(value) + " RWF";
}


// safely escaping raw strings to prevent HTML cross-Site Injection failures
function escapeHTML(str){
    if (typeof str !== 'string') return str;
    return str
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "'");
}

//calculating dashboard statistics and updates budget cap targets safely
export function calculateDashboardStates(){
    const records = state.records;
    const settings= state.settings;

    // The dashboard markup ships with a "Loading..." placeholder so the panel
    // is not blank before data arrives. Once this function runs the real
    // dashboard is ready, so swap the two over.
    const placeholder= document.getElementById("dashboard-placeholder");
    const dashboardContent= document.getElementById("dashboard-content");
    if (placeholder){
        placeholder.hidden= true;
    }
    if (dashboardContent){
        dashboardContent.hidden= false;
    }

    let totalRecordsSum= records.length;
    let totalSpentSum= 0;
    
    for (let i= 0; i < records.length; i++){
        totalSpentSum= totalSpentSum + records[i].amount;
    }

    const totalRecordsCard= document.getElementById("metric-total-records");
    if (totalRecordsCard){
        totalRecordsCard.textContent= totalRecordsSum;
    }

    const totalSpentCard= document.getElementById("metric-total-spent");
    if (totalSpentCard){
        totalSpentCard.textContent= formatMoney(totalSpentSum);
    }

    //Identifying top category safely 

    const categoryCounts= {};
    let topCategoryName= "No data yet";
    let highestCount= 0;

    for (let i=0; i < records.length; i++){
        const cat= records[i].category;
        if(categoryCounts[cat]=== undefined){
            categoryCounts[cat]= 1;

        }else{
            categoryCounts[cat]= categoryCounts[cat]+1;
        }
        
        if(categoryCounts[cat]> highestCount){
            highestCount= categoryCounts[cat];
            topCategoryName= cat;
        }
    }

    const topCategoryCard= document.getElementById("metric-top-categories");
    if(topCategoryCard){
        if(records.length===0){
            topCategoryCard.innerHTML= "<li>No data yet</li>";
        } else{
            topCategoryCard.innerHTML= `<li>${escapeHTML(topCategoryName)} (${highestCount})</li>`;
        }
    }


    // Aria Live region overage management logic

    const budgetStatusField= document.getElementById("budget-status");
    if(budgetStatusField){
        const parsedCap= parseFloat(settings.budgetCap) || 0;
        if (parsedCap<=0){
            budgetStatusField.textContent = "No budget cap configured in settings.";
            budgetStatusField.setAttribute("aria-live", "polite");

        }else{
            const remainingBalance= parsedCap - totalSpentSum;
            if(remainingBalance >=0){
                budgetStatusField.textContent= formatMoney(remainingBalance) + " remaining under your cap";
                budgetStatusField.setAttribute("aria-live", "polite");
            }else{
                const overageAmount= Math.abs(remainingBalance);
                budgetStatusField.textContent= "Warning: Budget cap exceeded by " + formatMoney(overageAmount);
                budgetStatusField.setAttribute("aria-live", "assertive");
            }
        }
    }

    // Drawn last, once the dashboard is visible: the canvas has no measurable
    // width while its container is still hidden.
    drawWeeklyChart(records);
}

/*
 * The chart is drawn at the device pixel ratio, so it has to be redrawn
 * when the canvas changes size or the viewer switches between the light
 * and dark themes.
 */
let redrawTimer = null;
function scheduleChartRedraw(){
    window.clearTimeout(redrawTimer);
    redrawTimer = window.setTimeout(function(){
        drawWeeklyChart(state.records);
    }, 150);
}

if (typeof window !== "undefined"){
    window.addEventListener("resize", scheduleChartRedraw);

    if (window.matchMedia){
        const darkScheme = window.matchMedia("(prefers-color-scheme: dark)");
        if (typeof darkScheme.addEventListener === "function"){
            darkScheme.addEventListener("change", scheduleChartRedraw);
        }
    }
}

// in this file i wil be processing, filtering, sorting, and rendering transactions model dynamically into the DOM view area.

export function renderRecords(){
    const tbody= document.getElementById("records-tbody");
    if (!tbody) return;
    tbody.innerHTML= "";
    // I am going to apply regex live search regex filter algoriths
    let filtered= [...state.records];
    if (state.searchPattern){
        filtered= filtered.filter(rec =>
            state.searchPattern.test(rec.description)||
            state.searchPattern.test(rec.category)||
            state.searchPattern.test(rec.amount.toString())||
            state.searchPattern.test(rec.date)
        );
    }

    //i am going to pply column sorting criteria
    const {key, direction} = state.currentSort;
    filtered.sort((a,b) => {
        let valA= a[key];
        let valB= b[key];

        if (typeof valA==='string'){
            return direction==='asc'
            ?valA.localeCompare(valB)
            : valB.localeCompare(valA);
        }else{
            //numeric comparison for amounts
            return direction==='asc' ? valA-valB: valB-valA;
        }
    
    });


// we are going to render
if (filtered.length===0){
    tbody.innerHTML= `<tr><td colspan="5" style="text-align: center;">No transaction records found your filters.</td></tr>`;
    return;
}

filtered.forEach(record =>{
    const tr= document.createElement("tr");

    //safely display strings
    const cleanDesc= escapeHTML(record.description);
    const cleanCat= escapeHTML(record.category);
    const cleanDate= escapeHTML(record.date);

    //displaying amount using to fixed
    const displayAmount= formatMoney(record.amount);

    //wrap rendering text entries within highlight modules
    const descHTML = highlightText(cleanDesc, state.searchPattern);
    const catHTML = highlightText(cleanCat, state.searchPattern);
    const dateHTML = highlightText(cleanDate, state.searchPattern);

    const amountHTML =highlightText(displayAmount, state.searchPattern);


    tr.innerHTML= `
        <td data-label="Date">${dateHTML}</td>
        <td data-label="Description">${descHTML}</td>
        <td data-label="Category">${catHTML}</td>
        <td data-label="Amount (RWF)">${amountHTML}</td>
        <td data-label="Actions">
            <button type="button" class="btn-delete" data-id="${record.id}">Delete</button>
        </td>
    `;
    tbody.appendChild(tr);
});    
    //updatin table header arrows visual indicator layout states
    const statusBox = document.getElementById("records-status");
    if (statusBox){
        statusBox.textContent= `showing ${filtered.length} transaction records.`;
    }
}
