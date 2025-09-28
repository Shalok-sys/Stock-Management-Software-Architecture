const mqtt = require("mqtt");

const BROKER = "mqtt://broker.hivemq.com:1883";
const client = mqtt.connect(BROKER);

// Catalogue with multiple shelf entries
const catalogue = [
  {
    storeId: "store-01",
    shelfId: "shelf-12",
    productId: "prod-45",
    unitWeight: 120,
    initialWeight: 2400,
  },
  {
    storeId: "store-01",
    shelfId: "shelf-13",
    productId: "prod-46",
    unitWeight: 250,
    initialWeight: 2500,
  },
  {
    storeId: "store-02",
    shelfId: "shelf-21",
    productId: "prod-99",
    unitWeight: 50,
    initialWeight: 1000,
  },
];

// Internal true weights (what inventory actually is)
const currentWeights = {};
const firstSent = {}; // track if first valid reading has been published
for (const item of catalogue) {
  currentWeights[item.shelfId] = item.initialWeight;
  firstSent[item.shelfId] = false;
}

// Simulation parameters
const PUBLISH_INTERVAL_MS = 30000;
const PROB_CHANGE = 0.6;
const MAX_UNIT_CHANGE = 1;
const PROB_MISHANDLE = 0.2;

function randomInt(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function clamp(n, min = 0) {
  return Math.max(min, n);
}

client.on("connect", () => {
  console.log("Connected to broker", BROKER);

  setInterval(() => {
    for (const item of catalogue) {
      const { storeId, shelfId, productId, unitWeight } = item;

      // Inventory may change
      if (Math.random() < PROB_CHANGE) {
        const unitDelta = randomInt(-MAX_UNIT_CHANGE, MAX_UNIT_CHANGE);
        const changeWeight = unitDelta * unitWeight;
        currentWeights[shelfId] = clamp(currentWeights[shelfId] + changeWeight);
      }

      let publishedWeight = currentWeights[shelfId];

      // Only allow mishandling *after* the first clean reading
      if (firstSent[shelfId] && Math.random() < PROB_MISHANDLE) {
        let offset = 0;
        const half = Math.max(1, Math.floor(unitWeight / 2));
        do {
          offset = randomInt(-half, half);
        } while (offset === 0 || Math.abs(offset) % unitWeight === 0);

        publishedWeight = clamp(currentWeights[shelfId] + offset);
      }

      // Construct message
      const message = {
        storeId,
        shelfId,
        productId,
        newWeight: publishedWeight,
        unitWeight,
        timestamp: new Date().toISOString(),
      };

      client.publish("/sensors/weights", JSON.stringify(message));
      console.log("Published:", message);

      // Mark that the first clean reading has been sent
      if (!firstSent[shelfId]) firstSent[shelfId] = true;
    }
  }, PUBLISH_INTERVAL_MS);
});

client.on("error", (err) => {
  console.error("MQTT error", err);
  client.end();
});
