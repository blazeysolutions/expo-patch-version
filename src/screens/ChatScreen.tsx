import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Ionicons } from '@expo/vector-icons';
import * as ImagePicker from 'expo-image-picker';
import {
  ActivityIndicator,
  Animated,
  Dimensions,
  FlatList,
  Image,
  KeyboardAvoidingView,
  Modal,
  PanResponder,
  PanResponderGestureState,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useAuth } from '../context/AuthContext';
import {
  ChatDirectoryEntry,
  ChatMessage,
  getChatAccountKey,
  getChatConversationId,
  sendChatMessage,
  subscribeToChatDirectory,
  subscribeToConversationMessages,
  subscribeToParticipantChatMessages,
  setChatReaction,
} from '../services/firebaseDatabase';

const CHAT_REACTION_EMOJIS = ['👍', '❤️', '😂', '😮', '😢', '😡'];
const PHOTO_DISMISS_THRESHOLD = 140;

export default function ChatScreen() {
  const { user, role } = useAuth();
  const insets = useSafeAreaInsets();
  const [directory, setDirectory] = useState<ChatDirectoryEntry[]>([]);
  const [extraChatPartners, setExtraChatPartners] = useState<ChatDirectoryEntry[]>([]);
  const [selectedAccountKey, setSelectedAccountKey] = useState('');
  const [messages, setMessages] = useState<ChatMessage[]>([]);
  const [allParticipantMessages, setAllParticipantMessages] = useState<ChatMessage[]>([]);
  const [lastSeenByConversation, setLastSeenByConversation] = useState<Record<string, number>>({});
  const [text, setText] = useState('');
  const [search, setSearch] = useState('');
  const [listFilter, setListFilter] = useState<'all' | 'unread'>('all');
  const [sending, setSending] = useState(false);
  const [uploadingImage, setUploadingImage] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [visibleMessageCount, setVisibleMessageCount] = useState(40);
  const [isDetailView, setIsDetailView] = useState(false);
  const [composerFocused, setComposerFocused] = useState(false);
  // Reaction state is now derived from messages
  const [reactionPickerMessageId, setReactionPickerMessageId] = useState('');
  const [photoViewerUri, setPhotoViewerUri] = useState('');
  const [photoViewerItems, setPhotoViewerItems] = useState<string[]>([]);
  const [photoViewerIndex, setPhotoViewerIndex] = useState(0);
  const [photoViewerLoading, setPhotoViewerLoading] = useState(false);
  const [photoViewerLoadError, setPhotoViewerLoadError] = useState(false);
  const [photoViewerReloadToken, setPhotoViewerReloadToken] = useState(0);
  const messageListRef = useRef<FlatList<ChatMessage> | null>(null);
  const photoListRef = useRef<FlatList<string> | null>(null);
  const photoViewerTranslateY = useRef(new Animated.Value(0)).current;
  const photoViewerOpacity = useRef(new Animated.Value(1)).current;
  const screenWidth = Dimensions.get('window').width;

  const selfAccountKey = useMemo(() => getChatAccountKey(user?.email || '', user?.uid || ''), [user?.email, user?.uid]);
  const selfUid = useMemo(() => String(user?.uid || '').trim(), [user?.uid]);
  const selfEmail = useMemo(() => String(user?.email || '').trim().toLowerCase(), [user?.email]);

  // --- Helper functions and chat logic omitted for brevity ---
  // ...existing code from your original ChatScreen.tsx...

  // Reaction logic: derive reactions from messages
  const reactionByMessageId = useMemo(() => {
    const map: Record<string, string> = {};
    for (const msg of messages) {
      if (msg.reactions && msg.reactions[selfAccountKey]) {
        map[msg.id] = msg.reactions[selfAccountKey];
      }
    }
    return map;
  }, [messages, selfAccountKey]);

  // Update handleReactionSelect to persist to Firebase
  const handleReactionSelect = useCallback(async (messageId: string, emoji: string) => {
    try {
      await setChatReaction(messageId, selfAccountKey, reactionByMessageId[messageId] === emoji ? '' : emoji);
    } catch (err) {
      setError('Failed to send reaction.');
    }
    setReactionPickerMessageId('');
  }, [reactionByMessageId, selfAccountKey]);

  // ...rest of your original ChatScreen.tsx logic and UI...
}
