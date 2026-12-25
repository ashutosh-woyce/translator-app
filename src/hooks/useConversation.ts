import { useEffect, useState, useSyncExternalStore } from 'react';
import { AppState } from 'react-native';
import { useServices } from '../services/appServices';

export type ConversationHook = ReturnType<typeof useConversation>;

/** One conversation for as long as the screen is mounted. */
export function useConversation() {
  const { createConversation } = useServices();
  const [conversation] = useState(createConversation);
  const state = useSyncExternalStore(conversation.subscribe, conversation.getState);

  useEffect(() => {
    const appState = AppState.addEventListener('change', next => {
      if (next === 'background') conversation.onBackground();
      if (next === 'active') conversation.onForeground();
    });
    return () => {
      appState.remove();
      conversation.dispose();
    };
  }, [conversation]);

  const { start, stop, cancel, retry, togglePlay, onLevel, setFocused } = conversation;
  return { ...state, start, stop, cancel, retry, togglePlay, onLevel, setFocused };
}
