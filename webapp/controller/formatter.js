sap.ui.define([], function () {
    "use strict";

    // Backend colour name (OutstandingDaysColor) -> ObjectStatus state.
    // To support a new colour, add one line here.
    var mColorStates = {
        GREEN: "Success",
        RED: "Error",
        YELLOW: "Warning",
        BLUE: "Information",
        ORANGE: "Indication02",
        TEAL: "Indication06",
        PURPLE: "Indication07",
        PINK: "Indication08",
        GREY: "None",
        GRAY: "None"
    };

    var oFormatter = {
        // Customer text colour: CustomercolourRed = 1 -> red ("Error"), otherwise normal text.
        customerColourState: function (vFlag) {
            return String(vFlag === undefined || vFlag === null ? "" : vFlag).trim() === "1" ? "Error" : "None";
        },

        stateValue: function (sopValue) {
            var value = parseInt(sopValue, 10);

            if (isNaN(value)) {
                return "Error";
            }
            if (value >= 1 && value <= 2) {
                return "Error";
            } else if (value >= 3 && value <= 4) {
                return "Warning";
            } else if (value === 5) {
                return "Success";
            }

            return "None";
        },

        percentValue: function (sopValue) {
            var value = parseInt(sopValue, 10);

            if (isNaN(value)) {
                return 0;
            }
            if (value < 1) {
                value = 1;
            } else if (value > 5) {
                value = 5;
            }

            return Math.round((value / 5) * 100);
        },

        riskState: function (sRiskLevel) {
            var sValue = (sRiskLevel || "").trim().toLowerCase();

            switch (sValue) {
                case "reject":
                case "high":
                case "high risk":
                    return "Error";
                case "review":
                case "medium":
                case "hold":
                    return "Warning";
                case "approved":
                case "approve":
                case "low":
                case "low risk":
                    return "Success";
                default:
                    return "None";
            }
        },

        // Colour of the Recommendation status, driven by OutstandingDaysColor.
        // Empty colour -> falls back to the recommendation text (riskState).
        // Unknown colour -> neutral ("None") until it is added to mColorStates (top of file).
        recommendationState: function (sColor, sVerdict) {
            var sKey = (sColor || "").trim().toUpperCase();
            if (!sKey) {
                return oFormatter.riskState(sVerdict);
            }
            return mColorStates[sKey] || "None";
        },

        formatDateTime: function (sDate) {
            if (!sDate) return "";
            const oDate = new Date(sDate);
            if (isNaN(oDate.getTime())) return sDate;
            const oDateFormat = sap.ui.core.format.DateFormat.getDateTimeInstance({
                pattern: "dd MMM yyyy, HH:mm"
            });
            return oDateFormat.format(oDate);
        },

        actionState: function (sAction) {
            switch ((sAction || "").toUpperCase()) {
                case "APPROVE": return "Success";
                case "REJECT": return "Error";
                case "INITIATE": return "Information";
                default: return "None";
            }
        },

        statusState: function (sStatus) {
            switch ((sStatus || "").trim().toUpperCase()) {
                case "PENDING": return "Warning";
                case "APPROVED": return "Success";
                case "REJECTED": return "Error";
                case "COMPLETE":
                case "COMPLETED": return "Success";
                default: return "None";
            }
        }
    };

    return oFormatter;
});
