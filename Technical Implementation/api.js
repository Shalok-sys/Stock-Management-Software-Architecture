const express = require("express");
const mongoose = require("mongoose");
const bodyParser = require("body-parser");

const LatestWeight = require("./models/LatestWeight.js");
const Event = require("./models/Event.js");

const app = express();
app.use(bodyParser.json());
// Add CORS middleware - Add this BEFORE your routes in api.js
app.use((req, res, next) => {
  res.header("Access-Control-Allow-Origin", "*");
  res.header(
    "Access-Control-Allow-Methods",
    "GET, POST, PUT, DELETE, PATCH, OPTIONS"
  );
  res.header(
    "Access-Control-Allow-Headers",
    "Origin, X-Requested-With, Content-Type, Accept, Authorization"
  );

  if (req.method === "OPTIONS") {
    res.sendStatus(200);
  } else {
    next();
  }
});
// connect to MongoDB
mongoose.connect(
  "mongodb+srv://romeo:8NF9BTNLzl6mdDtE@sit314.ywafb7x.mongodb.net/?retryWrites=true&w=majority&appName=sit314"
);

// Get latest weight by shelfId or productId
app.get("/weights/latest", async (req, res) => {
  const { shelfId, productId } = req.query;

  if (!shelfId && !productId) {
    return res
      .status(400)
      .json({ message: "Must provide shelfId or productId" });
  }

  // Build query dynamically
  const query = {};
  if (shelfId) query.shelfId = shelfId;
  if (productId) query.productId = productId;

  const latest = await LatestWeight.findOne(query).sort({ updatedAt: -1 }); // latest first
  if (!latest) return res.status(404).json({ message: "No record found" });

  res.json(latest);
});

// Post new event
app.post("/events", async (req, res) => {
  const event = new Event(req.body);
  await event.save();

  // update latestWeights only if not mishandling
  if (event.eventType !== "mishandling") {
    await LatestWeight.findOneAndUpdate(
      { shelfId: event.shelfId },
      {
        storeId: event.storeId,
        shelfId: event.shelfId,
        productId: event.productId,
        currentWeight: event.newWeight,
        updatedAt: event.timestamp,
      },
      { upsert: true, new: true }
    );
  }
  console.log("New event recorded:", event);
  res.status(201).json(event);
});

// Fix a mishandling event
app.patch("/events/:id/fix", async (req, res) => {
  const { id } = req.params;
  const { resolvedBy } = req.body; // only resolvedBy, no correctedWeight

  const event = await Event.findById(id);
  if (!event) return res.status(404).json({ message: "Event not found" });

  if (event.eventType !== "mishandling") {
    return res
      .status(400)
      .json({ message: "Only mishandling events can be fixed" });
  }

  event.resolved = true;
  event.reason = `Fixed by ${resolvedBy || "dashboard"}`;
  await event.save();

  // Do NOT update latestWeights — mishandled events never changed them

  res.json({ message: "Mishandling fixed", event });
});

// Delete all events - Add this to your api.js file
app.delete("/events", async (req, res) => {
  try {
    const result = await Event.deleteMany({});
    console.log(`Deleted ${result.deletedCount} events`);
    res.json({
      message: "All events deleted successfully",
      deletedCount: result.deletedCount,
    });
  } catch (error) {
    console.error("Error deleting events:", error);
    res.status(500).json({
      message: "Error deleting events",
      error: error.message,
    });
  }
});

// list events
app.get("/events", async (req, res) => {
  const events = await Event.find().sort({ timestamp: -1 });
  res.json(events);
});

const PORT = 3000;
app.listen(PORT, () => console.log(`API running on port ${PORT}`));
