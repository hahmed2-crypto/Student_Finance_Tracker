//t will collapse multiple spaces inot one space.
export function normalizeText(value){
    if (typeof value !=="string") return "";
    return value.replace(/\s+/g, " ");
}

/**I think i need to normalize trailing or leading spaces after i normalized so that we can reject the empty string as well after normalization.*/
export function validateDescription(value){

    if(typeof value !=="string"){ /**ALways going to check as for safety*/
        return{
            valid:false,
            message:"Description must be string"
        };
    }

    const descriptionPattern=/^\S(?:.*\S)?$/;

    if(!descriptionPattern.test(value)){ //this allows me to check when someone puts only space or just the field is empty.
        if (value.trim()===""){
            return{
                valid:false,
                message: "Description is required."
             };
        };

        return{
            valid: false,
            message:"Description cannot have leading or trailing spaces."
        }
    }

    // Otherwise, it passed our patterns and should be returned.
    return{
        valid: true,
        message: ""
    };
}

//I am going to work on the validateAmount with regex here

export function validateAmount(value){
    if (typeof value!== "string"){
        return{valid: false, message: "Amount must be a string input."};
    }

    // here is my regex pattern matching:
    const amountPattern=/^(0|[1-9]\d*)(\.\d{1,2})?$/;

    if(!value ||value.trim()===""){
        return{valid:false,message:"Amount is required"};
    }

    if (!amountPattern.test(value)){
        return{
            valid:false,
            message: "Amount must be digits only, no leading zeros, and at most two decimal places (e.g. 2350, 32.14)."
        
        };
    }

    return{
        valid: true,
        message: ""

    };

}

// here i will be writing my codes for validating Date

export function validateDate(value){
    if (typeof value !== "string"){
        return{
            valid: false,
            message: "Date must be a string input"};
        }

        // creating my pattern matching for dates here
        const datePattern= /^\d{4}-(0[1-9]|1[0-2])-(0[1-9]|[12]\d|3[01])$/;

        if (!value || value.trim()===""){
            return{
                valid: false,
                message: "Date is required"};
            }

        if (!datePattern.test(value)){
            return{
                valid: false,
                message: "Date must be in YYYY-MM-DD format"};
            }
        // we will check if the valid dat in the string format is in the actual calend with this validation(I'm using UTC)
        const parts = value.split("-");
        const y= parseInt(parts[0], 10);
        const m= parseInt(parts[1], 10) -1;
        const d =parseInt(parts[2], 10);

        const utcDate= new Date(Date.UTC(y, m, d));
        if (utcDate.getUTCFullYear() !== y || utcDate.getUTCMonth() !==m || utcDate.getUTCDate() !== d){
            return{
                valid: false,
                message: "The input date does not exist on the calendar"
            };
        }

        return {
            valid:true,
            message: ""
        };
}

//here i will be making sure that to validate selected or added categories allows letters, internal single spaces, and internal hyphens.

export function validateCategory(value){
    if(typeof value !=="string"){
        return{
            valid: false,
            message: "Category must  be a string input"
        };
    }

    //setting up the Pattern for validating the letters, internal spacing to single and internapl hyphens.
    const categoryPattern= /^[A-Za-z]+(?:[ -][A-Za-z]+)*$/;

    if (!value || value.trim()=== ""){
        return{
            valid:false,
            message: "Category selection is required"
        };
    }

    if (!categoryPattern.test(value)){
        return{
            valid:false,
            message: "Category can only contain letters, single spaces, or hyphens"
        };
    }

    return{
        valid:true,
        message: ""
    };
    //done with selection validation
}


//i also need to catch the consecutive duplicate words that could the user input

export function hasDuplicateWords(value){
    if (typeof value !== "string")
        return false;

    const duplicatePattern= /\b(\w+)\s+\1\b/i;
    return duplicatePattern.test(value);
};



/* -------------------------------------------------------------------
 * Imported records
 *
 * The README listed this as a known limitation: imported files were
 * trusted and written straight to storage, so a negative amount or a
 * malformed date could get in. This runs an imported record through the
 * same rules the Add Transaction form uses.
 *
 * JSON numbers are allowed for amount (validateAmount expects a string,
 * so a numeric 2500 is converted before checking). Negative values fail
 * because the amount pattern permits no leading minus sign.
 * ------------------------------------------------------------------- */

export function validateImportedRecord(record){
    const problems = [];

    if (!record || typeof record !== "object" || Array.isArray(record)){
        return { valid: false, problems: ["Entry is not a record object."] };
    }

    const description = typeof record.description === "string" ? record.description : "";
    const descriptionCheck = validateDescription(description);
    if (!descriptionCheck.valid){
        problems.push("description: " + descriptionCheck.message);
    }

    // amount may arrive as a JSON number or as a string
    let amountAsText = "";
    if (typeof record.amount === "number" && Number.isFinite(record.amount)){
        amountAsText = String(record.amount);
    } else if (typeof record.amount === "string"){
        amountAsText = record.amount.trim();
    }
    const amountCheck = validateAmount(amountAsText);
    if (!amountCheck.valid){
        problems.push("amount: " + amountCheck.message);
    }

    const date = typeof record.date === "string" ? record.date : "";
    const dateCheck = validateDate(date);
    if (!dateCheck.valid){
        problems.push("date: " + dateCheck.message);
    }

    const category = typeof record.category === "string" ? record.category : "";
    const categoryCheck = validateCategory(category);
    if (!categoryCheck.valid){
        problems.push("category: " + categoryCheck.message);
    }

    return { valid: problems.length === 0, problems: problems };
}

/*
 * Filters a list of imported records into the ones that pass validation
 * and a list of human-readable reasons for the ones that did not, so the
 * user is told what was dropped instead of it failing silently.
 */

export function filterValidRecords(records){
    const accepted = [];
    const rejected = [];

    for (let i = 0; i < records.length; i++){
        const check = validateImportedRecord(records[i]);
        if (check.valid){
            accepted.push(records[i]);
        } else {
            rejected.push({ index: i + 1, problems: check.problems });
        }
    }

    return { accepted: accepted, rejected: rejected };
}
