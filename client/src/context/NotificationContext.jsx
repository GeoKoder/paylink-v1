import { useCallback, useEffect, useMemo, useState } from 'react';
import { socket } from '../socket';
import { NotificationContext } from './useNotifications';

export function NotificationProvider({ children }) {
  const [notifications, setNotifications] = useState([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [toast, setToast] = useState(null);

  useEffect(() => {
    let active = true;

    fetch('/api/notifications')
      .then((response) => response.json())
      .then((result) => {
        if (!active || !result.success) return;
        setNotifications(result.data.items);
        setUnreadCount(result.data.unreadCount);
      })
      .catch(() => {});

    const watch = () => socket.emit('watch-merchant');
    const onNotification = (notification) => {
      setNotifications((current) => [notification, ...current].slice(0, 30));
      setUnreadCount((count) => count + 1);
      setToast(notification);
    };

    socket.on('connect', watch);
    socket.on('notification', onNotification);
    socket.connect();
    if (socket.connected) watch();

    return () => {
      active = false;
      socket.off('connect', watch);
      socket.off('notification', onNotification);
      socket.disconnect();
    };
  }, []);

  const markAllRead = useCallback(async () => {
    setUnreadCount(0);
    setNotifications((current) => current.map((item) => ({ ...item, read: true })));
    await fetch('/api/notifications/read-all', { method: 'POST' }).catch(() => {});
  }, []);

  const dismissToast = useCallback(() => setToast(null), []);

  const value = useMemo(
    () => ({ notifications, unreadCount, markAllRead, toast, dismissToast }),
    [notifications, unreadCount, markAllRead, toast, dismissToast],
  );

  return <NotificationContext.Provider value={value}>{children}</NotificationContext.Provider>;
}
