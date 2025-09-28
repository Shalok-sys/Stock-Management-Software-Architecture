const mongoose = require("mongoose");
const eventSchema = new mongoose.Schema({
  storeId: String,
  shelfId: String,
  productId: String,
  eventType: {
    type: String,
    enum: ["initialization", "stock_addition", "stock_removal", "mishandling"],
  },
  previousWeight: Number,
  newWeight: Number,
  quantity: Number,
  timestamp: Date,
  resolved: { type: Boolean, default: false },
  reason: String, // only used for mishandling
});

const Event = mongoose.model("Event", eventSchema);
module.exports = Event;
