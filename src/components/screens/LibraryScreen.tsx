import React, { useState, useMemo, useEffect, useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { useNavigate } from '@tanstack/react-router';
import { Route } from '../../routes/library';
import { formatDistanceToNow } from 'date-fns';

// Import existing stores
import { useNotesStore, Note } from '../../stores/notesStore';
import { useRecordingStore } from '../../stores/recordingStore';
import { useAudioStore } from '../../stores/audioStore';

// Import redesigned UI components
import { Button } from '../ui/button';
import { Input } from '../ui/input';
import { Plus, Search, Play, Pause, Trash2, Bot } from 'lucide-react';
import { AppHeader } from '../Layout/AppHeader';
import { AddButton } from '../AddButton';
import { cn } from '../../lib/utils';
import { MarkdownPreview } from '../MarkdownPreview';

interface LibraryScreenProps {
  onUploadAudio: () => void;
  onUploadMarkdown: () => void;
}

export const LibraryScreen: React.FC<LibraryScreenProps> = ({ onUploadAudio, onUploadMarkdown }) => {
  // Get everything from stores
  const { notes, deleteNote, createNote } = useNotesStore();
  const { startRecordingFlow } = useRecordingStore();
  const { playAudio, togglePlayPause, currentPlayingAudioUrl, globalIsPlaying } = useAudioStore();
  const navigate = useNavigate({ from: Route.id });
  const { q: searchInput = '' } = Route.useSearch();

  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [noteToDelete, setNoteToDelete] = useState<Note | null>(null);

  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const newSearch = e.target.value;
    navigate({ search: (prev) => ({ ...prev, q: newSearch || undefined }), replace: true });
  };

  // Filter notes to only show top-level notes (no parent)
  const topLevelNotes = useMemo(() => {
    return notes.filter(note => !note.sourceNoteIds || note.sourceNoteIds.length === 0);
  }, [notes]);

  // Build matching helpers for search
  const terms = useMemo(() => searchInput.toLowerCase().split(/\s+/).filter(Boolean), [searchInput]);

  const matches = useCallback((note: Note) => {
    if (!searchInput) return false;
    const haystack = [
      note.title || '',
      note.content || '',
      ...(note.tags || []),
      note.agentId || ''
    ].join(' ').toLowerCase();
    return terms.every(t => haystack.includes(t));
  }, [searchInput, terms]);

  const hasMatchInSubtree = useCallback(function hasMatchInSubtreeLocal(note: Note): boolean {
    if (!searchInput) return true;
    if (matches(note)) return true;
    const children = getChildNotes(note.id);
    for (const child of children) {
      if (hasMatchInSubtreeLocal(child)) return true;
    }
    return false;
  }, [searchInput, matches, notes]);

  // Apply search filter
  const filteredNotes = useMemo(() => {
    // When empty, show top-level only
    if (!searchInput) return topLevelNotes;

    // Show only top-level notes whose subtree matches
    return topLevelNotes.filter(n => hasMatchInSubtree(n));
  }, [topLevelNotes, searchInput, hasMatchInSubtree]);

  // Group notes by date
  const groupedNotes = useMemo(() => {
    const groups: { [key: string]: Note[] } = {};
    const now = new Date();

    filteredNotes.forEach(note => {
      if (!note) return;
      const noteDate = new Date(note.lastEdited);
      const diffInDays = Math.floor((now.getTime() - noteDate.getTime()) / (1000 * 60 * 60 * 24));

      let groupKey: string;
      if (diffInDays === 0) {
        groupKey = 'Today';
      } else if (diffInDays === 1) {
        groupKey = 'Yesterday';
      } else if (diffInDays < 7) {
        groupKey = 'This Week';
      } else if (diffInDays < 30) {
        groupKey = 'This Month';
      } else {
        groupKey = 'Older';
      }

      if (!groups[groupKey]) {
        groups[groupKey] = [];
      }
      groups[groupKey].push(note);
    });

    return groups;
  }, [filteredNotes]);

  // Helper function to get a plain text preview of content for cards
  const getContentPreview = (content: string, maxLength: number = 120) => {
    if (!content) return '';

    // Get first paragraph and truncate if needed
    const firstParagraph = content.split('\n')[0];
    return firstParagraph.length > maxLength ? firstParagraph.slice(0, maxLength) + '...' : firstParagraph;
  };

  // Get child notes for a given parent note
  function getChildNotes(parentId: string): Note[] {
    if (!parentId) return [];
    return notes.filter(note =>
      note && note.sourceNoteIds && note.sourceNoteIds.includes(parentId)
    ).sort((a, b) => b.lastEdited - a.lastEdited);
  }

  // Recursive function to render a note with its children
  const renderNoteWithChildren = (note: Note, level: number = 0) => {
    if (!note) return null;
    const isSearching = !!searchInput;
    const isMatch = matches(note);
    const formattedDate = formatDistanceToNow(new Date(note.lastEdited), { addSuffix: true });
    const childNotes = getChildNotes(note.id);
    const visibleChildren = isSearching ? childNotes.filter(c => hasMatchInSubtree(c)) : childNotes;
    const isAgentNote = note.type === 'agent';
    const hasAudio = note.audioUrl !== null && note.audioUrl !== undefined;
    const formattedDuration = note.duration ?
      `${Math.floor(note.duration / 60)}:${(note.duration % 60).toString().padStart(2, '0')}` :
      null;

    const handleNoteClick = (note: Note) => {
      navigate({ to: `/note/${note.id}` });
    };

    const visibleTags = (note.tags || []).filter(tag => tag !== 'ai-generated');

    return (
      <div key={note.id}>
        <div
          className={cn(
            'border-b border-border py-3 transition-colors',
            isSearching && !isMatch ? 'opacity-60 cursor-default py-2' : 'cursor-pointer hover:bg-muted/50'
          )}
          onClick={() => {
            if (!isSearching || isMatch) navigate({ to: '/note/$id', params: { id: note.id } });
          }}
        >
          <div className="flex items-start gap-3">
            {/* Main content */}
            <div className="flex-1 min-w-0">
              {/* Title row with delete button */}
              <div className="flex items-start justify-between mb-1 relative">
                <h3 className="font-medium pr-8 line-clamp-2">
                  {note.title || 'Untitled Note'}
                  {isSearching && !isMatch && (
                    <span className="ml-2 text-xs text-muted-foreground">(contains matches)</span>
                  )}
                </h3>
                <Button
                  variant="ghost"
                  size="icon"
                  onClick={(e) => {
                    e.stopPropagation();
                    setNoteToDelete(note);
                    setShowDeleteConfirm(true);
                  }}
                  aria-label="Delete note"
                  className="h-6 w-6 p-0 absolute top-0 right-0 text-muted-foreground hover:text-destructive"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>

              {/* Content preview */}
              {(!isSearching || isMatch) && note.content && (
                <MarkdownPreview content={(note.content)} className="text-sm text-muted-foreground mb-2 line-clamp-2" />
              )}

              {/* Info row: AI marker (what the left bar used to mean), date, duration, child count */}
              {(!isSearching || isMatch) && (
                <div className="flex items-center text-xs text-muted-foreground mb-2">
                  {isAgentNote && (
                    <>
                      <span className="inline-flex items-center gap-1" title="Generated by an AI agent">
                        <Bot className="h-3 w-3" aria-hidden="true" />
                        AI
                      </span>
                      <span className="mx-1">•</span>
                    </>
                  )}
                  {hasAudio && (
                    <>
                      <Button
                        variant="ghost"
                        onClick={(e) => {
                          e.stopPropagation();
                          if (note.audioUrl) {
                            if (currentPlayingAudioUrl === note.audioUrl && globalIsPlaying) {
                              togglePlayPause();
                            } else {
                              playAudio(note.audioUrl);
                            }
                          }
                        }}
                        aria-label={currentPlayingAudioUrl === note.audioUrl && globalIsPlaying ? 'Pause' : 'Play'}
                        className="h-8 -my-2 -ml-2 pl-2 pr-0 gap-1 hover:bg-transparent text-xs font-normal text-muted-foreground hover:text-foreground"
                      >
                        {currentPlayingAudioUrl === note.audioUrl && globalIsPlaying ? (
                          <Pause className="h-3.5 w-3.5" />
                        ) : (
                          <Play className="h-3.5 w-3.5" />
                        )}
                        {formattedDuration}
                      </Button>
                      <span className="mx-1">•</span>
                    </>
                  )}
                  <span>{formattedDate}</span>
                  {!hasAudio && formattedDuration && (
                    <>
                      <span className="mx-1">•</span>
                      <span>{formattedDuration}</span>
                    </>
                  )}
                  {visibleChildren.length > 0 && (
                    <>
                      <span className="mx-1">•</span>
                      <span>{visibleChildren.length} child note{visibleChildren.length !== 1 ? 's' : ''}</span>
                    </>
                  )}
                </div>
              )}

              {/* Tags row. ai-generated is hidden: the AI marker above already says it */}
              {(!isSearching || isMatch) && visibleTags.length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {visibleTags.map(tag => (
                    <span
                      key={tag}
                      onClick={(e) => {
                        e.stopPropagation();
                        navigate({ search: { q: tag } });
                      }}
                      className="inline-flex items-center px-1.5 py-0 rounded-sm text-xs
                               border border-border text-muted-foreground
                               cursor-pointer hover:text-foreground hover:bg-muted"
                    >
                      {tag}
                    </span>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Child notes hang off a 1px neutral thread, not a bar on each card */}
        {visibleChildren.length > 0 && (
          <div className="ml-3 pl-3 border-l border-border">
            {visibleChildren.map(childNote => renderNoteWithChildren(childNote, level + 1))}
          </div>
        )}
      </div>
    );
  };

  return (
    <div className="h-full flex flex-col max-w-4xl mx-auto">
      {/* Header with AppHeader component */}
      <AppHeader
        title="Library"
        actions={
          <AddButton
            onStartRecording={startRecordingFlow}
            onUploadAudio={onUploadAudio}
            onUploadMarkdown={onUploadMarkdown}
            onCreateNote={() => {
              const newNoteId = createNote();
              navigate({ to: '/note/$id', params: { id: newNoteId } });
            }}
          />
        }
      />

      {/* Main content */}
      <div className="flex-1 overflow-auto">
        <div className="p-4 space-y-4">
          {/* Search */}
          <div className="relative">
            <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              type="search"
              placeholder="Search notes..."
              className="w-full pl-10"
              value={searchInput}
              onChange={handleSearchChange}
            />
          </div>

          {/* Notes List */}
          <div className="space-y-6">
            {Object.keys(groupedNotes).length > 0 ? (
              Object.entries(groupedNotes).map(([groupName, groupNotes]) => (
                <div key={groupName}>
                  <h2 className="text-sm font-medium text-muted-foreground uppercase tracking-wide mb-3">
                    {groupName}
                  </h2>
                  <div className="border-t border-border">
                    {groupNotes.map(note => renderNoteWithChildren(note))}
                  </div>
                </div>
              ))
            ) : (
              <div className="text-center py-12">
                <div className="text-muted-foreground mb-4">
                  {searchInput ? 'No notes match your search' : 'No notes yet'}
                </div>
                {!searchInput && (
                  <Button onClick={() => startRecordingFlow()}>
                    <Plus className="h-4 w-4 mr-2" />
                    Create your first note
                  </Button>
                )}
              </div>
            )}
          </div>
        </div>
      </div>
      
      {/* Delete Confirmation Modal */}
      <AnimatePresence>
        {showDeleteConfirm && noteToDelete && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            className="fixed inset-0 bg-black/50 flex items-center justify-center p-4 z-50"
          >
            <motion.div
              initial={{ opacity: 0, scale: 0.95 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.95 }}
              className="bg-background rounded-xl p-6 max-w-md w-full border border-border"
            >
              <h3 className="text-lg font-semibold mb-4">Delete Note</h3>
              <p className="mb-2">
                Are you sure you want to delete "{noteToDelete.title}"?
              </p>
              <p className="text-muted-foreground text-sm mb-6">
                This action cannot be undone.
              </p>
              <div className="flex justify-end gap-2">
                <Button
                  variant="outline"
                  onClick={() => {
                    setNoteToDelete(null);
                    setShowDeleteConfirm(false);
                  }}
                >
                  Cancel
                </Button>
                <Button
                  variant="destructive"
                  onClick={() => {
                    deleteNote(noteToDelete.id);
                    setNoteToDelete(null);
                    setShowDeleteConfirm(false);
                  }}
                >
                  Delete Note
                </Button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};