sap.ui.define([
    "sap/ui/core/mvc/Controller",
    "sap/ui/core/Fragment",
    "sap/m/MessageToast",
    "sap/ui/model/json/JSONModel"
], function (Controller, Fragment, MessageToast, JSONModel) {
    "use strict";

    return Controller.extend("creditedge.controller.App", {

        onInit: function () {
            var oAirbotModel = new JSONModel({
                messages: [
                    { role: "bot", text: "Hi, Ask me about orders, credit risk, or delay scores." }
                ],
                busy: false
            });
            this.getView().setModel(oAirbotModel, "airbot");
            this._pAirbotPopover = null;
        },

        onSetTheme: function () {
            var core = sap.ui.getCore();
            var current = core.getConfiguration().getTheme();
            var isDark = current.indexOf("dark") > -1;
            core.applyTheme(isDark ? "sap_horizon" : "sap_horizon_dark");
        },

        onNotification: function (oEvent) {
            MessageToast.show("No new notifications");
        },

        onProfilePress: function (oEvent) {
            var oButton = oEvent.getSource();
            var oView = this.getView();

            if (!this._pProfilePopover) {
                this._pProfilePopover = Fragment.load({
                    id: oView.getId(),
                    name: "creditedge.fragment.ProfilePopover",
                    controller: this
                }).then(function (oPopover) {
                    oView.addDependent(oPopover);
                    return oPopover;
                });
            }

            this._pProfilePopover.then(function (oPopover) {
                oPopover.openBy(oButton);
            });
        },

        onLogout: function () {
            // clear session / navigate to login
            MessageToast.show("Logging out...");
        },

        // ===================== AIRBOT =====================

        onAirbotTogglePress: function (oEvent) {
            var oButton = oEvent.getSource();
            this._getAirbotPopover().then(function (oPopover) {
                if (oPopover.isOpen()) {
                    oPopover.close();
                } else {
                    oPopover.openBy(oButton);
                }
            });
        },

        onAirbotClosePress: function () {
            if (this._pAirbotPopover) {
                this._pAirbotPopover.then(function (oPopover) {
                    oPopover.close();
                });
            }
        },

        onAirbotSend: function () {
            var oView = this.getView();
            var oInput = oView.byId("airbotInput");
            var sText = oInput.getValue().trim();

            if (!sText) {
                return;
            }

            var oModel = oView.getModel("airbot");
            var aMessages = oModel.getProperty("/messages");

            aMessages.push({ role: "user", text: sText });
            oModel.setProperty("/messages", aMessages);
            oModel.setProperty("/busy", true);
            oInput.setValue("");

            this._scrollAirbotToBottom();

            // Replace with actual AIRBOT backend call
            this._callAirbotBackend(sText).then(function (sReply) {
                aMessages.push({ role: "bot", text: sReply });
                oModel.setProperty("/messages", aMessages);
                oModel.setProperty("/busy", false);
                this._scrollAirbotToBottom();
            }.bind(this)).catch(function () {
                aMessages.push({ role: "bot", text: "Sorry, I couldn't process that. Please try again." });
                oModel.setProperty("/messages", aMessages);
                oModel.setProperty("/busy", false);
            });
        },

        // _callAirbotBackend: function (sQuery) {
        //     // TODO: wire to real endpoint, e.g. POST /api/airbot/query
        //     return new Promise(function (resolve) {
        //         setTimeout(function () {
        //             resolve("This is a placeholder response for: \"" + sQuery + "\"");
        //         }, 800);
        //     });
        // },
        _callAirbotBackend: function (sQuery) {
            var oKpi = this.getView().getModel("kpiModel");
            var n = function (sKey) {
                return (oKpi && oKpi.getProperty("/" + sKey)) || 0;
            };
            var q = sQuery.toLowerCase();

            // Order matters: the first matching rule wins.
            var aRules = [
                {
                    re: /\b(hello|hi|hey|good (morning|afternoon))\b/,
                    reply: function () {
                        return "Hi! I'm AIRBOT. I can summarise orders on hold, approvals, rejections and risk. Try \"how many orders are on hold?\"";
                    }
                },
                {
                    re: /(recommend.*reject|high.?risk|risky)/,
                    reply: function () {
                        return n("HighRiskOrders") + " order(s) are recommended to reject based on delay, utilization and SOP scores. Open the On Hold tab and filter Recommendation = Reject to review them.";
                    }
                },
                {
                    re: /(hold|pending|waiting)/,
                    reply: function () {
                        return n("InHold") + " of " + n("TotalOrders") + " orders are currently on hold. Select them in the table and use Approve, Reject or Re Predict.";
                    }
                },
                {
                    re: /(auto.?release|automatic)/,
                    reply: function () {
                        return n("AutoReleaseCount") + " order(s) were auto released by the system without manual approval.";
                    }
                },
                {
                    re: /approv/,
                    reply: function () {
                        return n("ApprovedOrders") + " order(s) have been approved. The Approved tab also shows whether each was AUTO or MANUAL.";
                    }
                },
                {
                    re: /reject/,
                    reply: function () {
                        return n("RejectedOrders") + " order(s) have been rejected. You can re-initiate them from the Rejected tab.";
                    }
                },
                {
                    re: /(delay|late|overdue|outstanding)/,
                    reply: function () {
                        var a = (oKpi && oKpi.getProperty("/DelayRanges")) || [];
                        if (!a.length) {
                            return "I don't have delay data loaded yet.";
                        }
                        return "Delay breakdown: " + a.map(function (r) {
                            return r.label + " (" + r.count + ")";
                        }).join(", ") + ".";
                    }
                },
                {
                    re: /(summary|overview|status|how are we|dashboard)/,
                    reply: function () {
                        return "Overview: " + n("TotalOrders") + " total, " + n("InHold") + " on hold, " +
                            n("ApprovedOrders") + " approved, " + n("RejectedOrders") + " rejected, " +
                            n("AutoReleaseCount") + " auto released, " + n("HighRiskOrders") + " recommended to reject.";
                    }
                },
                {
                    re: /(help|what can you|capabilit)/,
                    reply: function () {
                        return "I can tell you about: orders on hold, approved, rejected, high-risk orders, auto releases, delays, and give a full overview.";
                    }
                },
                {
                    re: /\b(thanks|thank you)\b/,
                    reply: function () {
                        return "You're welcome! Anything else?";
                    }
                }
            ];

            var oRule = aRules.find(function (r) { return r.re.test(q); });
            var sReply = oRule
                ? oRule.reply()
                : "I'm not sure about \"" + sQuery + "\" yet. Try asking about orders on hold, approvals, rejections, delays or say \"overview\".";

            // Random 0.6 to 1.4 s delay so it feels like the bot is thinking.
            var iDelay = 600 + Math.random() * 800;
            return new Promise(function (resolve) {
                setTimeout(function () { resolve(sReply); }, iDelay);
            });
        },

        _scrollAirbotToBottom: function () {
            var oList = this.getView().byId("airbotMessageList");
            if (oList) {
                setTimeout(function () {
                    var oDom = oList.getDomRef();
                    if (oDom) {
                        oDom.scrollTop = oDom.scrollHeight;
                    }
                }, 50);
            }
        },

        _getAirbotPopover: function () {
            if (!this._pAirbotPopover) {
                this._pAirbotPopover = Fragment.load({
                    id: this.getView().getId(),
                    name: "creditedge.fragment.Airbot",
                    controller: this
                }).then(function (oPopover) {
                    this.getView().addDependent(oPopover);
                    return oPopover;
                }.bind(this));
            }
            return this._pAirbotPopover;
        }
    });
});