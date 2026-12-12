import { useEffect, useMemo, useState } from "react";
import AdminPageHeader from "../../components/admin/AdminPageHeader";
import { subscribeToAllBookings } from "../../services/bookingService";
import {
  deleteNotification,
  markAllAdminNotificationsAsRead,
  markNotificationAsRead,
  markNotificationAsUnread,
  setNotificationArchived,
  subscribeToAllNotifications,
} from "../../services/notificationService";
import { subscribeToAllPayments } from "../../services/paymentService";

function toIso(value) {
  if (!value) return new Date().toISOString();
  if (typeof value.toDate === "function") return value.toDate().toISOString();
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? new Date().toISOString()
    : date.toISOString();
}

function formatNotificationTime(iso) {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "";
  return date.toLocaleString("en-PH", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

const NOTIF_ICONS = {
  payment: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="2" y="5" width="20" height="14" rx="2" />
      <line x1="2" y1="10" x2="22" y2="10" />
    </svg>
  ),
  booking: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <rect x="3" y="4" width="18" height="18" rx="2" />
      <line x1="16" y1="2" x2="16" y2="6" />
      <line x1="8" y1="2" x2="8" y2="6" />
      <line x1="3" y1="10" x2="21" y2="10" />
    </svg>
  ),
  system: (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M18 8a6 6 0 0 0-12 0c0 7-3 9-3 9h18s-3-2-3-9" />
      <path d="M13.7 21a2 2 0 0 1-3.4 0" />
    </svg>
  ),
};

function notificationKind(title) {
  if (/payment/i.test(title || "")) return "payment";
  if (/booking/i.test(title || "")) return "booking";
  return "system";
}

export default function Notifications() {
  const [firestoreItems, setFirestoreItems] = useState([]);
  const [activityItems, setActivityItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [dismissedActivity, setDismissedActivity] = useState(() => {
    try {
      return JSON.parse(
        localStorage.getItem("laundrymateAdminDismissedAlerts") || "[]"
      );
    } catch {
      return [];
    }
  });
  const [archivedActivity, setArchivedActivity] = useState(() => {
    try {
      return JSON.parse(
        localStorage.getItem("laundrymateAdminArchivedAlerts") || "[]"
      );
    } catch {
      return [];
    }
  });
  const [selectedItem, setSelectedItem] = useState(null);
  const [showArchived, setShowArchived] = useState(false);
  const [readActivity, setReadActivity] = useState(() => {
    try {
      return JSON.parse(
        localStorage.getItem("laundrymateAdminReadAlerts") || "[]"
      );
    } catch {
      return [];
    }
  });

  useEffect(() => {
    const unsubNotifications = subscribeToAllNotifications(
      (items) => {
        setFirestoreItems(
          items.map((item) => ({
            id: item.id,
            title: item.title || "LaundryMate update",
            message: item.message || "",
            read: item.read === true,
            archived: item.archived === true,
            createdAt: toIso(item.created_at),
            source: "firestore",
          }))
        );
        setLoading(false);
      },
      (loadError) => {
        console.error(loadError);
        setError("Unable to load stored notifications.");
        setLoading(false);
      }
    );

    let payments = [];
    let bookings = [];

    const rebuildActivity = () => {
      const alerts = [];

      payments
        .filter((payment) => payment.payment_status === "Pending")
        .slice(0, 20)
        .forEach((payment) => {
          alerts.push({
            id: `payment-${payment.id}`,
            title: "Payment pending verification",
            message: `${payment.customer_name || "Customer"} submitted a ${
              payment.payment_method || "payment"
            } of ₱${Number(payment.amount || 0).toLocaleString("en-PH")} for booking #${
              payment.booking_id?.slice(-6) || "N/A"
            }.`,
            read: false,
            createdAt: toIso(payment.created_at),
            source: "activity",
          });
        });

      bookings
        .filter((booking) => String(booking.status || "").toLowerCase() === "pending")
        .slice(0, 20)
        .forEach((booking) => {
          alerts.push({
            id: `booking-${booking.id}`,
            title: "New booking awaiting staff",
            message: `${
              booking.customer_name || "Customer"
            } placed a booking that still needs acceptance.`,
            read: false,
            createdAt: toIso(booking.created_at || booking.booking_date),
            source: "activity",
          });
        });

      alerts.sort(
        (a, b) => new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
      setActivityItems(alerts);
    };

    const unsubPayments = subscribeToAllPayments(
      (list) => {
        payments = list;
        rebuildActivity();
      },
      (paymentError) => console.error(paymentError)
    );

    const unsubBookings = subscribeToAllBookings(
      (list) => {
        bookings = list;
        rebuildActivity();
      },
      (bookingError) => console.error(bookingError)
    );

    return () => {
      unsubNotifications?.();
      unsubPayments?.();
      unsubBookings?.();
    };
  }, []);

  const isItemArchived = (item) =>
    item.source === "firestore"
      ? item.archived === true
      : archivedActivity.includes(item.id);

  const items = useMemo(() => {
    const dismissed = new Set(dismissedActivity);
    const merged = [
      ...firestoreItems,
      ...activityItems
        .filter((item) => !dismissed.has(item.id))
        .map((item) => ({
          ...item,
          read: item.read || readActivity.includes(item.id),
        })),
    ];
    return merged
      .filter((item) => isItemArchived(item) === showArchived)
      .sort(
        (a, b) =>
          new Date(b.createdAt).getTime() - new Date(a.createdAt).getTime()
      );
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [firestoreItems, activityItems, dismissedActivity, archivedActivity, readActivity, showArchived]);

  const unreadCount = useMemo(() => {
    const dismissed = new Set(dismissedActivity);
    const archived = new Set(archivedActivity);
    const readIds = new Set(readActivity);
    return [
      ...firestoreItems.filter((item) => item.archived !== true),
      ...activityItems.filter(
        (item) =>
          !dismissed.has(item.id) &&
          !archived.has(item.id) &&
          !readIds.has(item.id)
      ),
    ].filter((item) => !item.read).length;
  }, [firestoreItems, activityItems, dismissedActivity, archivedActivity, readActivity]);

  const markAllRead = async () => {
    try {
      await markAllAdminNotificationsAsRead();
      setFirestoreItems((current) =>
        current.map((item) => ({ ...item, read: true }))
      );
      setActivityItems((current) =>
        current.map((item) => ({ ...item, read: true }))
      );
      const nextRead = activityItems.map((item) => item.id);
      setReadActivity(nextRead);
      localStorage.setItem(
        "laundrymateAdminReadAlerts",
        JSON.stringify(nextRead)
      );
    } catch (markError) {
      console.error(markError);
      alert("Could not mark notifications as read.");
    }
  };

  const removeItem = async (item) => {
    if (item.source === "firestore") {
      try {
        await deleteNotification(item.id);
      } catch (deleteError) {
        console.error(deleteError);
        alert("Could not remove notification.");
      }
      return;
    }

    const next = [...dismissedActivity, item.id];
    setDismissedActivity(next);
    localStorage.setItem(
      "laundrymateAdminDismissedAlerts",
      JSON.stringify(next)
    );
    setArchivedActivity((current) =>
      current.filter((id) => id !== item.id)
    );
    if (selectedItem?.id === item.id) setSelectedItem(null);
  };

  const toggleArchive = async (item) => {
    const archiving = !isItemArchived(item);
    if (item.source === "firestore") {
      try {
        await setNotificationArchived(item.id, archiving);
      } catch (archiveError) {
        console.error(archiveError);
        alert("Could not update notification.");
      }
      return;
    }
    const next = archiving
      ? [...archivedActivity, item.id]
      : archivedActivity.filter((id) => id !== item.id);
    setArchivedActivity(next);
    localStorage.setItem(
      "laundrymateAdminArchivedAlerts",
      JSON.stringify(next)
    );
    if (archiving) setSelectedItem(null);
  };

  const toggleRead = async (item) => {
    if (item.source !== "firestore") {
      setReadActivity((current) => {
        const next = current.includes(item.id)
          ? current.filter((id) => id !== item.id)
          : [...current, item.id];
        localStorage.setItem(
          "laundrymateAdminReadAlerts",
          JSON.stringify(next)
        );
        return next;
      });
      return;
    }
    try {
      if (item.read) {
        await markNotificationAsUnread(item.id);
      } else {
        await markNotificationAsRead(item.id);
      }
    } catch (readError) {
      console.error(readError);
    }
  };

  const selectedArchived = selectedItem ? isItemArchived(selectedItem) : false;

  return (
    <>
      <AdminPageHeader
        title="Notifications"
        description="Live payment, booking, and system activity."
      />
      <section className="portal-card notification-list">
        <div className="section-heading">
          <strong>
            {loading
              ? "Loading…"
              : showArchived
                ? `${items.length} archived`
                : `${unreadCount} unread notifications`}
          </strong>
          <div className="heading-actions">
            <button
              className="light-action ghost"
              type="button"
              onClick={() => setShowArchived((value) => !value)}
            >
              {showArchived ? "Back to inbox" : "View archived"}
            </button>
            <button className="light-action" type="button" onClick={markAllRead}>
              Mark all as read
            </button>
          </div>
        </div>
        {error && <p style={{ color: "#b91c1c" }}>{error}</p>}
        {!loading && items.length === 0 ? (
          <p style={{ color: "#64748b" }}>
            {showArchived
              ? "No archived notifications."
              : "No notifications yet."}
          </p>
        ) : (
          items.map((item) => {
            const kind = notificationKind(item.title);
            return (
              <article
                className={`${item.read ? "read" : "unread"} notif-${kind}`}
                key={item.id}
                onClick={() => setSelectedItem(item)}
              >
                <span className="notif-icon">{NOTIF_ICONS[kind]}</span>
                <div className="notif-body">
                  <div className="notif-top">
                    <strong>{item.title}</strong>
                    <time dateTime={item.createdAt}>
                      {formatNotificationTime(item.createdAt)}
                    </time>
                  </div>
                  <p>{item.message}</p>
                </div>
                <button
                  type="button"
                  aria-label="Notification actions"
                  onClick={(event) => {
                    event.stopPropagation();
                    setSelectedItem(item);
                  }}
                >
                  ⋯
                </button>
              </article>
            );
          })
        )}
      </section>

      {selectedItem && (
        <div
          className="notif-modal-backdrop"
          onClick={() => setSelectedItem(null)}
        >
          <div
            className="notif-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="notif-modal-title"
            onClick={(event) => event.stopPropagation()}
          >
            <div className="notif-modal-head">
              <span
                className={`notif-icon notif-${notificationKind(selectedItem.title)}`}
              >
                {NOTIF_ICONS[notificationKind(selectedItem.title)]}
              </span>
              <div>
                <strong id="notif-modal-title">
                  {selectedItem.title}
                </strong>
                <time dateTime={selectedItem.createdAt}>
                  {formatNotificationTime(selectedItem.createdAt)}
                </time>
              </div>
              <button
                type="button"
                className="notif-modal-close"
                aria-label="Close"
                onClick={() => setSelectedItem(null)}
              >
                ×
              </button>
            </div>
            <p className="notif-modal-message">{selectedItem.message}</p>
            <div className="notif-modal-actions">
              <button
                type="button"
                className="light-action"
                onClick={() => toggleRead(selectedItem)}
              >
                {selectedItem.read
                  ? "Mark as unread"
                  : "Mark as read"}
              </button>
              <button
                type="button"
                className="light-action"
                onClick={() => toggleArchive(selectedItem)}
              >
                {selectedArchived ? "Unarchive" : "Archive"}
              </button>
              <button
                type="button"
                className="light-action danger"
                onClick={() => removeItem(selectedItem)}
              >
                Delete
              </button>
            </div>
          </div>
        </div>
      )}
    </>
  );
}
