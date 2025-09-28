import React, { useState, useEffect } from "react";
import {
  RefreshCw,
  Trash2,
  CheckCircle,
  AlertTriangle,
  Package,
  Clock,
} from "lucide-react";

const API_BASE =
  "http://StockLoadBalancer-1134847134.us-east-1.elb.amazonaws.com:3000";

const InventoryDashboard = () => {
  const [events, setEvents] = useState([]);
  const [latestWeights, setLatestWeights] = useState([]);
  const [mishandledEvents, setMishandledEvents] = useState([]);
  const [loading, setLoading] = useState(false);
  const [activeTab, setActiveTab] = useState("events");

  // Filters
  const [eventFilter, setEventFilter] = useState("");
  const [weightFilter, setWeightFilter] = useState("");
  const [selectedProductId, setSelectedProductId] = useState("");

  // Fetch all data
  const fetchData = async () => {
    setLoading(true);
    try {
      await Promise.all([fetchEvents(), fetchLatestWeights()]);
    } catch (error) {
      console.error("Error fetching data:", error);
    } finally {
      setLoading(false);
    }
  };

  // Fetch events
  const fetchEvents = async () => {
    try {
      const response = await fetch(`${API_BASE}/events`);
      const data = await response.json();
      setEvents(data);

      // Filter mishandled events that are not resolved
      const mishandled = data.filter(
        (event) => event.eventType === "mishandling" && !event.resolved
      );
      setMishandledEvents(mishandled);
    } catch (error) {
      console.error("Error fetching events:", error);
    }
  };

  // Fetch latest weights
  const fetchLatestWeights = async () => {
    try {
      // Since the API requires shelfId or productId, we'll get unique products from events first
      const response = await fetch(`${API_BASE}/events`);
      const eventsData = await response.json();

      const uniqueProducts = [
        ...new Set(eventsData.map((event) => event.productId)),
      ];
      const weightPromises = uniqueProducts.map(async (productId) => {
        try {
          const weightResponse = await fetch(
            `${API_BASE}/weights/latest?productId=${productId}`
          );
          if (weightResponse.ok) {
            return await weightResponse.json();
          }
          return null;
        } catch (error) {
          console.error(
            `Error fetching weight for product ${productId}:`,
            error
          );
          return null;
        }
      });

      const weights = await Promise.all(weightPromises);
      setLatestWeights(weights.filter((w) => w !== null));
    } catch (error) {
      console.error("Error fetching latest weights:", error);
    }
  };

  // Clear all events
  const clearAllEvents = async () => {
    if (
      !window.confirm(
        "Are you sure you want to delete all events? This action cannot be undone."
      )
    ) {
      return;
    }

    try {
      const response = await fetch(`${API_BASE}/events`, {
        method: "DELETE",
      });

      if (response.ok) {
        await fetchData();
        alert("All events cleared successfully!");
      } else {
        throw new Error("Failed to delete events");
      }
    } catch (error) {
      console.error("Error clearing events:", error);
      alert("Error clearing events. Please try again.");
    }
  };

  // Fix mishandling event
  const fixMishandling = async (
    eventId,
    correctedWeight,
    resolvedBy = "dashboard"
  ) => {
    try {
      const response = await fetch(`${API_BASE}/events/${eventId}/fix`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          correctedWeight: parseFloat(correctedWeight),
          resolvedBy,
        }),
      });

      if (response.ok) {
        await fetchData();
        alert("Mishandling event fixed successfully!");
      } else {
        throw new Error("Failed to fix mishandling event");
      }
    } catch (error) {
      console.error("Error fixing mishandling:", error);
      alert("Error fixing mishandling. Please try again.");
    }
  };

  useEffect(() => {
    fetchData();
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  // Filter functions
  const filteredEvents = events.filter((event) => {
    if (!eventFilter) return true;
    return (
      event.eventType.toLowerCase().includes(eventFilter.toLowerCase()) ||
      event.productId?.toLowerCase().includes(eventFilter.toLowerCase()) ||
      event.shelfId?.toLowerCase().includes(eventFilter.toLowerCase())
    );
  });

  const filteredWeights = latestWeights.filter((weight) => {
    if (!weightFilter) return true;
    return (
      weight.productId?.toLowerCase().includes(weightFilter.toLowerCase()) ||
      weight.shelfId?.toLowerCase().includes(weightFilter.toLowerCase())
    );
  });

  const getEventTypeColor = (eventType, resolved = false) => {
    if (eventType === "mishandling" && !resolved)
      return "text-red-600 bg-red-50";
    if (eventType === "mishandling" && resolved)
      return "text-green-600 bg-green-50";
    if (eventType === "initialization") return "text-blue-600 bg-blue-50";
    if (eventType === "stock_addition") return "text-green-600 bg-green-50";
    if (eventType === "stock_removal") return "text-orange-600 bg-orange-50";
    return "text-gray-600 bg-gray-50";
  };

  const formatDate = (dateString) => {
    return new Date(dateString).toLocaleString();
  };

  return (
    <div className="min-h-screen bg-gray-50 p-6">
      <div className="max-w-7xl mx-auto">
        <div className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900 flex items-center gap-2">
            <Package className="text-blue-600" />
            Inventory Management Dashboard
          </h1>
          <p className="text-gray-600 mt-2">
            Monitor events, track weights, and manage inventory issues
          </p>
        </div>

        {/* Navigation Tabs */}
        <div className="mb-6">
          <div className="border-b border-gray-200">
            <nav className="-mb-px flex space-x-8">
              {[
                { id: "events", label: "Event Log", icon: Clock },
                { id: "weights", label: "Latest Weights", icon: Package },
                {
                  id: "mishandled",
                  label: "Mishandled Events",
                  icon: AlertTriangle,
                },
              ].map(({ id, label, icon: Icon }) => (
                <button
                  key={id}
                  onClick={() => setActiveTab(id)}
                  className={`py-2 px-1 border-b-2 font-medium text-sm flex items-center gap-2 ${
                    activeTab === id
                      ? "border-blue-500 text-blue-600"
                      : "border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300"
                  }`}
                >
                  <Icon size={16} />
                  {label}
                  {id === "mishandled" && mishandledEvents.length > 0 && (
                    <span className="bg-red-100 text-red-800 text-xs px-2 py-1 rounded-full">
                      {mishandledEvents.length}
                    </span>
                  )}
                </button>
              ))}
            </nav>
          </div>
        </div>

        {/* Global Actions */}
        <div className="mb-6 flex gap-4">
          <button
            onClick={fetchData}
            disabled={loading}
            className="bg-blue-600 text-white px-4 py-2 rounded-lg hover:bg-blue-700 disabled:opacity-50 flex items-center gap-2"
          >
            <RefreshCw size={16} className={loading ? "animate-spin" : ""} />
            {loading ? "Refreshing..." : "Refresh All"}
          </button>

          <button
            onClick={clearAllEvents}
            className="bg-red-600 text-white px-4 py-2 rounded-lg hover:bg-red-700 flex items-center gap-2"
          >
            <Trash2 size={16} />
            Clear All Events
          </button>
        </div>

        {/* Events Tab */}
        {activeTab === "events" && (
          <div className="bg-white rounded-lg shadow-md p-6">
            <div className="mb-4 flex justify-between items-center">
              <h2 className="text-xl font-semibold">Event Log</h2>
              <input
                type="text"
                placeholder="Filter events..."
                value={eventFilter}
                onChange={(e) => setEventFilter(e.target.value)}
                className="border border-gray-300 rounded-lg px-3 py-2 w-64"
              />
            </div>

            <div className="overflow-x-auto">
              <table className="w-full table-auto">
                <thead className="bg-gray-50">
                  <tr>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                      Timestamp
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                      Type
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                      Store ID
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                      Shelf ID
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                      Product ID
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                      Previous Weight
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                      New Weight
                    </th>
                    <th className="px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase">
                      Status
                    </th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-200">
                  {filteredEvents.map((event, index) => (
                    <tr key={event._id || index}>
                      <td className="px-4 py-3 text-sm text-gray-900">
                        {formatDate(event.timestamp)}
                      </td>
                      <td className="px-4 py-3">
                        <span
                          className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${getEventTypeColor(
                            event.eventType,
                            event.resolved
                          )}`}
                        >
                          {event.eventType}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-900">
                        {event.storeId}
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-900">
                        {event.shelfId}
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-900">
                        {event.productId}
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-900">
                        {event.previousWeight?.toFixed(2)}
                      </td>
                      <td className="px-4 py-3 text-sm text-gray-900">
                        {event.newWeight?.toFixed(2)}
                      </td>
                      <td className="px-4 py-3">
                        {event.eventType === "mishandling" && (
                          <span
                            className={`inline-flex items-center gap-1 px-2 py-1 text-xs font-semibold rounded-full ${
                              event.resolved
                                ? "text-green-800 bg-green-100"
                                : "text-red-800 bg-red-100"
                            }`}
                          >
                            {event.resolved ? (
                              <CheckCircle size={12} />
                            ) : (
                              <AlertTriangle size={12} />
                            )}
                            {event.resolved ? "Resolved" : "Pending"}
                          </span>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
              {filteredEvents.length === 0 && (
                <div className="text-center py-8 text-gray-500">
                  No events found
                </div>
              )}
            </div>
          </div>
        )}

        {/* Latest Weights Tab */}
        {activeTab === "weights" && (
          <div className="bg-white rounded-lg shadow-md p-6">
            <div className="mb-4 flex justify-between items-center">
              <h2 className="text-xl font-semibold">Latest Weights</h2>
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="Filter by product ID..."
                  value={weightFilter}
                  onChange={(e) => setWeightFilter(e.target.value)}
                  className="border border-gray-300 rounded-lg px-3 py-2 w-48"
                />
                <select
                  value={selectedProductId}
                  onChange={(e) => setSelectedProductId(e.target.value)}
                  className="border border-gray-300 rounded-lg px-3 py-2"
                >
                  <option value="">All Products</option>
                  {[...new Set(latestWeights.map((w) => w.productId))].map(
                    (productId) => (
                      <option key={productId} value={productId}>
                        {productId}
                      </option>
                    )
                  )}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              {filteredWeights
                .filter(
                  (weight) =>
                    !selectedProductId || weight.productId === selectedProductId
                )
                .map((weight, index) => (
                  <div
                    key={weight._id || index}
                    className="border border-gray-200 rounded-lg p-4 hover:shadow-md transition-shadow"
                  >
                    <div className="flex justify-between items-start mb-2">
                      <h3 className="font-semibold text-gray-900">
                        Product: {weight.productId}
                      </h3>
                      <span className="text-2xl font-bold text-blue-600">
                        {weight.currentWeight?.toFixed(2)} kg
                      </span>
                    </div>
                    <div className="text-sm text-gray-600 space-y-1">
                      <div>Store: {weight.storeId}</div>
                      <div>Shelf: {weight.shelfId}</div>
                      <div>Updated: {formatDate(weight.updatedAt)}</div>
                    </div>
                  </div>
                ))}
            </div>
            {filteredWeights.filter(
              (weight) =>
                !selectedProductId || weight.productId === selectedProductId
            ).length === 0 && (
              <div className="text-center py-8 text-gray-500">
                No weight data found
              </div>
            )}
          </div>
        )}

        {/* Mishandled Events Tab */}
        {activeTab === "mishandled" && (
          <div className="bg-white rounded-lg shadow-md p-6">
            <div className="mb-4 flex justify-between items-center">
              <h2 className="text-xl font-semibold">Mishandled Events</h2>
              <span className="text-sm text-gray-500">
                {mishandledEvents.length} unresolved mishandling
                {mishandledEvents.length !== 1 ? "s" : ""}
              </span>
            </div>

            <div className="space-y-4">
              {mishandledEvents.map((event) => (
                <MishandlingCard
                  key={event._id}
                  event={event}
                  onFix={fixMishandling}
                />
              ))}
              {mishandledEvents.length === 0 && (
                <div className="text-center py-8 text-gray-500 flex flex-col items-center gap-2">
                  <CheckCircle size={48} className="text-green-400" />
                  <p>No unresolved mishandling events!</p>
                </div>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
};

// Component for handling mishandling events
const MishandlingCard = ({ event, onFix }) => {
  // const [resolvedBy, setResolvedBy] = useState("dashboard");

  const handleFix = () => {
    onFix(event._id, "dashboard"); // only pass resolvedBy
  };

  return (
    <div className="border border-red-200 bg-red-50 rounded-lg p-4">
      <div className="flex justify-between items-start mb-3">
        <div className="flex items-center gap-2">
          <AlertTriangle className="text-red-600" size={20} />
          <h3 className="font-semibold text-red-900">Mishandling Event</h3>
        </div>
        <span className="text-sm text-gray-500">
          {new Date(event.timestamp).toLocaleString()}
        </span>
      </div>

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-4 text-sm">
        <div>
          <span className="font-medium">Store:</span> {event.storeId}
        </div>
        <div>
          <span className="font-medium">Shelf:</span> {event.shelfId}
        </div>
        <div>
          <span className="font-medium">Product:</span> {event.productId}
        </div>
        <div>
          <span className="font-medium">Current Weight:</span>{" "}
          {event.newWeight?.toFixed(2)} kg
        </div>
      </div>

      {event.reason && (
        <div className="mb-3 text-sm">
          <span className="font-medium">Reason:</span> {event.reason}
        </div>
      )}

      <div className="flex justify-end">
        <button
          onClick={handleFix}
          className="bg-green-600 text-white px-4 py-2 rounded-lg hover:bg-green-700 flex items-center gap-2"
        >
          <CheckCircle size={16} />
          Fix Issue
        </button>
      </div>
    </div>
  );
};

export default InventoryDashboard;
