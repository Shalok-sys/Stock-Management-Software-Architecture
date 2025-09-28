const mongoose = require("mongoose");

const latestWeightSchema = new mongoose.Schema({
  storeId: String,
  shelfId: String,
  productId: String,
  currentWeight: Number,
  updatedAt: Date,
});

const LatestWeight = mongoose.model("LatestWeight", latestWeightSchema);
module.exports = LatestWeight;
