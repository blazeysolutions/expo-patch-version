import { DataSnapshot, getDatabase, limitToLast, onValue, push, query, ref, set } from 'firebase/database';
import { firebaseApp } from '../config/firebase';

export type DemoItem = {
  id: string;
  title: string;
};

export type UserRole = 'admin' | 'user';

export type AdminRecord = {
  id: string;
  name: string;
  email: string;
  phone: string;
  message: string;
  timestamp: string;
  checkedAt: string;
  checkedIn: boolean;
  role: UserRole;
  imageUrl: string;
};

export type AdminLog = {
  id: string;
  action: string;
  user: string;
  timestamp: string;
};

export type UserProfile = {
  uid: string;
  email: string;
  username: string;
  role: UserRole;
  roleLabel: string;
};

export type ChatMessage = {
  id: string;
  text: string;
  createdAt: number;
  senderEmail: string;
  senderUid: string;
  senderAccountKey: string;
  senderRole: string;
  conversationId: string;
  counterpartEmail: string;
  counterpartUid: string;
  counterpartAccountKey: string;
  reactions?: Record<string, string>; // accountKey -> emoji
};

export type ChatContact = {
  email: string;
  uid: string;
  accountKey: string;
  role: UserRole;
};

export type ChatDirectoryEntry = ChatContact & {
  displayName: string;
  photoUrl: string;
};

const database = getDatabase(firebaseApp);
const fallbackAdminEmails = new Set(['blazekultura@gmail.com', 'mayjane@gmail.com', 'sangyawfest@gmail.com']);
const readOnlyEmail = 'user@gmail.com';

const normalizeItems = (snapshot: DataSnapshot): DemoItem[] => {
  const value = snapshot.val() as Record<string, { title?: string } | string> | null;

  if (!value) {
    return [];
  }

  return Object.entries(value).map(([id, raw]) => {
    if (typeof raw === 'string') {
      return { id, title: raw };
    }

    return {
      id,
      title: raw.title ?? id,
    };
  });
};

export const subscribeToDemoItems = (
  onData: (items: DemoItem[]) => void,
  onError: (error: Error) => void,
): (() => void) => {
  const itemsRef = ref(database, 'mobileDemo/items');

  return onValue(
    itemsRef,
    (snapshot) => {
      onData(normalizeItems(snapshot));
    },
    onError,
  );
};

const normalizeRole = (snapshot: DataSnapshot, email: string): UserRole => {
  const value = snapshot.val() as { role?: string; roleLabel?: string } | null;
  const rawRole = String(value?.role || value?.roleLabel || '').trim().toLowerCase();

  if (rawRole === 'admin') {
    return 'admin';
  }

  if (rawRole === 'user') {
    return 'user';
  }

  return fallbackAdminEmails.has(String(email || '').toLowerCase()) ? 'admin' : 'user';
};

const normalizeEmail = (value: unknown): string => String(value || '').trim().toLowerCase();

export const getChatAccountKey = (email: string, uid: string): string => {
  const normalizedUid = String(uid || '').trim().toLowerCase();
  if (normalizedUid) return normalizedUid;
  return normalizeEmail(email);
};

export const getChatConversationId = (accountA: string, accountB: string): string => {
  const pair = [String(accountA || '').trim().toLowerCase(), String(accountB || '').trim().toLowerCase()]
    .filter(Boolean)
    .sort();
  return pair.join('::');
};

export const subscribeToUserRole = (
  uid: string,
  email: string,
  onData: (role: UserRole) => void,
  onError: (error: Error) => void,
): (() => void) => {
  const userRef = ref(database, `users/${uid}`);

  return onValue(
    userRef,
    (snapshot) => {
      onData(normalizeRole(snapshot, email));
    },
    onError,
  );
};

const normalizeAdminRecord = (id: string, raw: Record<string, unknown>): AdminRecord => {
  const roleRaw = String(raw.role || raw.roleLabel || '').trim().toLowerCase();
  const checkedAt = String(raw.checkedAt || '').trim();
  const timestamp = String(raw.Timestamp || raw.timestamp || '').trim();

  return {
    id,
    name: String(raw.Name || raw.name || '').trim() || 'Unknown',
    email: String(raw.Email || raw.email || '').trim(),
    phone: String(raw.Phone || raw.phone || '').trim(),
    message: String(raw.Message || raw.message || '').trim(),
    timestamp,
    checkedAt,
    checkedIn: Boolean(raw.checkedIn || checkedAt),
    role: roleRaw === 'admin' ? 'admin' : 'user',
    imageUrl: String(raw.ImageURL || raw.imageUrl || raw.photoUrl || '').trim(),
  };
};

const normalizeAdminLog = (id: string, raw: Record<string, unknown>): AdminLog => {
  return {
    id,
    action: String(raw.action || '').trim() || 'ACTION',
    user: String(raw.user || '').trim() || 'unknown',
    timestamp: String(raw.timestamp || '').trim(),
  };
};

export const subscribeToAdminRecords = (
  onData: (records: AdminRecord[]) => void,
  onError: (error: Error) => void,
): (() => void) => {
  const recordsRef = ref(database, 'data');

  return onValue(
    recordsRef,
    (snapshot) => {
      const value = snapshot.val() as Record<string, Record<string, unknown>> | null;

      if (!value) {
        onData([]);
        return;
      }

      const records = Object.entries(value)
        .map(([id, row]) => normalizeAdminRecord(id, row || {}))
        .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

      onData(records);
    },
    onError,
  );
};

export const subscribeToAdminLogs = (
  onData: (logs: AdminLog[]) => void,
  onError: (error: Error) => void,
): (() => void) => {
  const logsRef = query(ref(database, 'logs'), limitToLast(100));

  return onValue(
    logsRef,
    (snapshot) => {
      const value = snapshot.val() as Record<string, Record<string, unknown>> | null;

      if (!value) {
        onData([]);
        return;
      }

      const logs = Object.entries(value)
        .map(([id, row]) => normalizeAdminLog(id, row || {}))
        .sort((a, b) => new Date(b.timestamp).getTime() - new Date(a.timestamp).getTime());

      onData(logs);
    },
    onError,
  );
};

export const subscribeToUserProfile = (
  uid: string,
  fallbackEmail: string,
  onData: (profile: UserProfile) => void,
  onError: (error: Error) => void,
): (() => void) => {
  const profileRef = ref(database, `users/${uid}`);

  return onValue(
    profileRef,
    (snapshot) => {
      const value = snapshot.val() as Record<string, unknown> | null;
      const role = normalizeRole(snapshot, fallbackEmail);

      onData({
        uid,
        email: String(value?.email || fallbackEmail || '').trim(),
        username: String(value?.username || value?.displayName || '').trim(),
        role,
        roleLabel: role === 'admin' ? 'Admin' : 'User',
      });
    },
    onError,
  );
};

export const subscribeToPrimaryChatContact = (
  currentUid: string,
  currentEmail: string,
  isAdmin: boolean,
  onData: (contact: ChatContact) => void,
  onError: (error: Error) => void,
): (() => void) => {
  const usersRef = ref(database, 'users');

  return onValue(
    usersRef,
    (snapshot) => {
      const users = snapshot.val() as Record<string, Record<string, unknown>> | null;
      const normalizedCurrentUid = String(currentUid || '').trim();
      const normalizedCurrentEmail = normalizeEmail(currentEmail);

      if (isAdmin) {
        const accountKey = getChatAccountKey(readOnlyEmail, '');
        onData({
          email: readOnlyEmail,
          uid: '',
          accountKey,
          role: 'user',
        });
        return;
      }

      if (users) {
        const adminEntry = Object.entries(users).find(([uid, node]) => {
          const email = normalizeEmail(node.email);
          const role = String(node.role || node.roleLabel || '').toLowerCase();
          const isSameUser = uid === normalizedCurrentUid || email === normalizedCurrentEmail;
          if (isSameUser) return false;
          return role === 'admin';
        });

        if (adminEntry) {
          const [uid, node] = adminEntry;
          const email = normalizeEmail(node.email);
          onData({
            email,
            uid,
            accountKey: getChatAccountKey(email, uid),
            role: 'admin',
          });
          return;
        }
      }

      const fallbackEmail = [...fallbackAdminEmails][0] || 'blazekultura@gmail.com';
      onData({
        email: fallbackEmail,
        uid: '',
        accountKey: getChatAccountKey(fallbackEmail, ''),
        role: 'admin',
      });
    },
    onError,
  );
};

export const subscribeToChatDirectory = (
  currentUid: string,
  currentEmail: string,
  isAdmin: boolean,
  onData: (entries: ChatDirectoryEntry[]) => void,
  onError: (error: Error) => void,
): (() => void) => {
  const usersRef = ref(database, 'users');

  return onValue(
    usersRef,
    (snapshot) => {
      const users = snapshot.val() as Record<string, Record<string, unknown>> | null;
      const normalizedCurrentUid = String(currentUid || '').trim();
      const normalizedCurrentEmail = normalizeEmail(currentEmail);

      const entries = users
        ? Object.entries(users)
            .map(([uid, node]) => {
              const email = normalizeEmail(node.email);
              const roleRaw = String(node.role || node.roleLabel || '').trim().toLowerCase();
              const role: UserRole = roleRaw === 'admin' ? 'admin' : 'user';
              const displayName = String(node.displayName || node.username || node.name || email.split('@')[0] || 'User').trim();
              return {
                uid,
                email,
                accountKey: getChatAccountKey(email, uid),
                role,
                displayName,
                photoUrl: String(node.photoUrl || node.photoURL || node.profilePhoto || '').trim(),
              };
            })
            .filter((item) => !!item.email)
            .filter((item) => item.uid !== normalizedCurrentUid && item.email !== normalizedCurrentEmail)
        : [];

      let filtered = entries;
      if (!isAdmin) {
        filtered = entries.filter((item) => item.role === 'admin');
      }

      const sorted = filtered.sort((a, b) => {
        if (a.role !== b.role) {
          if (a.role === 'user') return -1;
          if (b.role === 'user') return 1;
        }
        return a.displayName.localeCompare(b.displayName);
      });

      onData(sorted);
    },
    onError,
  );
};

const normalizeChatMessage = (id: string, raw: Record<string, unknown>): ChatMessage => {
  return {
    id,
    text: String(raw.text || '').trim(),
    createdAt: Number(raw.createdAt || raw.timestamp || 0) || 0,
    senderEmail: normalizeEmail(raw.senderEmail),
    senderUid: String(raw.senderUid || '').trim(),
    senderAccountKey: String(raw.senderAccountKey || getChatAccountKey(String(raw.senderEmail || ''), String(raw.senderUid || ''))).trim().toLowerCase(),
    senderRole: String(raw.senderRole || '').trim(),
    conversationId: String(raw.conversationId || '').trim().toLowerCase(),
    counterpartEmail: normalizeEmail(raw.counterpartEmail),
    counterpartUid: String(raw.counterpartUid || '').trim(),
    counterpartAccountKey: String(raw.counterpartAccountKey || getChatAccountKey(String(raw.counterpartEmail || ''), String(raw.counterpartUid || ''))).trim().toLowerCase(),
    reactions: (raw.reactions as Record<string, string>) || {},
  };
};
// Set a reaction for a message (accountKey -> emoji)
export const setChatReaction = async (
  messageId: string,
  accountKey: string,
  emoji: string
): Promise<void> => {
  const messageRef = ref(database, `messages/${messageId}/reactions/${accountKey}`);
  if (emoji) {
    await set(messageRef, emoji);
  } else {
    // Remove reaction if empty
    await set(messageRef, null);
  }
};

export const subscribeToConversationMessages = (
  conversationId: string,
  selfAccountKey: string,
  counterpartAccountKey: string,
  selfEmail: string,
  counterpartEmail: string,
  onData: (messages: ChatMessage[]) => void,
  onError: (error: Error) => void,
): (() => void) => {
  const roomRef = query(ref(database, 'messages'), limitToLast(300));
  const normalizedConversationId = String(conversationId || '').trim().toLowerCase();
  const selfKey = String(selfAccountKey || '').trim().toLowerCase();
  const counterpartKey = String(counterpartAccountKey || '').trim().toLowerCase();
  const selfEmailNormalized = normalizeEmail(selfEmail);
  const counterpartEmailNormalized = normalizeEmail(counterpartEmail);

  return onValue(
    roomRef,
    (snapshot) => {
      const value = snapshot.val() as Record<string, Record<string, unknown>> | null;
      if (!value) {
        if (typeof onData === 'function') onData([]);
        else console.error('[subscribeToConversationMessages] onData is not a function:', onData);
        return;
      }

      // Accept both formats for conversationId (with and without uid: prefix)
      const altConversationId = normalizedConversationId.replace(/uid:/g, '');

      const messages = Object.entries(value)
        .map(([id, row]) => normalizeChatMessage(id, row || {}))
        .filter((item) => String((value[item.id] || {}).kind || '') === 'chat')
        .filter((item) => {
          if (item.conversationId === normalizedConversationId || item.conversationId === altConversationId) {
            return true;
          }

          const sender = String(item.senderAccountKey || '').toLowerCase();
          const counterpart = String(item.counterpartAccountKey || '').toLowerCase();
          const matchesPair =
            (sender === selfKey && counterpart === counterpartKey) ||
            (sender === counterpartKey && counterpart === selfKey);
          if (matchesPair) return true;

          const senderEmail = normalizeEmail(item.senderEmail);
          const counterEmail = normalizeEmail(item.counterpartEmail);
          const matchesEmailPair =
            (senderEmail === selfEmailNormalized && counterEmail === counterpartEmailNormalized) ||
            (senderEmail === counterpartEmailNormalized && counterEmail === selfEmailNormalized);

          return matchesEmailPair;
        })
        .sort((a, b) => a.createdAt - b.createdAt);

      if (typeof onData === 'function') onData(messages);
      else console.error('[subscribeToConversationMessages] onData is not a function:', onData);
    },
    onError,
  );
};

export const subscribeToParticipantChatMessages = (
  participantAccountKey: string,
  onData: (messages: ChatMessage[]) => void,
  onError: (error: Error) => void,
): (() => void) => {
  // Debug: log all arguments and types
  console.log('[subscribeToParticipantChatMessages] participantAccountKey:', participantAccountKey);
  console.log('[subscribeToParticipantChatMessages] onData:', onData, 'type:', typeof onData);
  console.log('[subscribeToParticipantChatMessages] onError:', onError, 'type:', typeof onError);

  let safeOnData = onData;
  let safeOnError = onError;
  if (typeof onData !== 'function') {
    const err = new Error('[subscribeToParticipantChatMessages] onData is not a function: ' + String(onData));
    console.error(err.stack);
    console.error('[subscribeToParticipantChatMessages] onData is not a function:', onData);
    safeOnData = () => {};
  }
  if (typeof onError !== 'function') {
    const err = new Error('[subscribeToParticipantChatMessages] onError is not a function: ' + String(onError));
    console.error(err.stack);
    console.error('[subscribeToParticipantChatMessages] onError is not a function:', onError);
    safeOnError = () => {};
  }

  const roomRef = query(ref(database, 'messages'), limitToLast(600));
  const participantKey = String(participantAccountKey || '').trim().toLowerCase();

  return onValue(
    roomRef,
    (snapshot) => {
      const value = snapshot.val() as Record<string, Record<string, unknown>> | null;
      if (!value) {
        safeOnData([]);
        return;
      }

      const messages = Object.entries(value)
        .map(([id, row]) => normalizeChatMessage(id, row || {}))
        .filter((item) => String((value[item.id] || {}).kind || '') === 'chat')
        .filter((item) => item.senderAccountKey === participantKey || item.counterpartAccountKey === participantKey)
        .sort((a, b) => a.createdAt - b.createdAt);

      safeOnData(messages);
    },
    safeOnError,
  );
};

type SendChatInput = {
  text: string;
  senderEmail: string;
  senderUid: string;
  senderAccountKey: string;
  senderRole: string;
  counterpartEmail: string;
  counterpartUid: string;
  counterpartAccountKey: string;
  conversationId: string;
};

export const sendChatMessage = async (payload: SendChatInput): Promise<void> => {
  const createdAt = Date.now();
  await set(push(ref(database, 'messages')), {
    kind: 'chat',
    text: payload.text,
    createdAt,
    senderEmail: normalizeEmail(payload.senderEmail),
    senderUid: payload.senderUid,
    senderAccountKey: payload.senderAccountKey,
    senderRole: payload.senderRole,
    counterpartEmail: normalizeEmail(payload.counterpartEmail),
    counterpartUid: payload.counterpartUid,
    counterpartAccountKey: payload.counterpartAccountKey,
    conversationId: payload.conversationId,
  });
};