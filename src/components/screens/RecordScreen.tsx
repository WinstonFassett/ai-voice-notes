import React, { useCallback } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { MicrophoneIcon } from '@heroicons/react/24/solid';
import { useRecordingStore } from '../../stores/recordingStore';
import { useAudioStore } from '../../stores/audioStore';

// Helper function to format time in MM:SS format
const formatTime = (seconds: number): string => {
  const mins = Math.floor(seconds / 60);
  const secs = seconds % 60;
  return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
};

export const RecordScreen: React.FC = () => {
  // Get everything from stores
  const { isRecording, isPaused, recordingTime, startRecordingFlow, pauseRecordingFlow, resumeRecordingFlow, stopRecordingFlow } = useRecordingStore();
  const { currentPlayingAudioUrl, closePlayer } = useAudioStore();
  
  // We don't need this function anymore as we've moved the logic to handleStartRecording

  const handleStartRecording = useCallback(async () => {
    try {
      // Cancel any active playback before starting recording
      if (currentPlayingAudioUrl) {
        closePlayer();
      }
      await startRecordingFlow();
      // Note: Navigation to note detail will be handled by the recording store
      // when it creates a note from the recording
    } catch (error) {
      console.error('Failed to start recording:', error);
      // Show error message to user
    }
  }, [startRecordingFlow, currentPlayingAudioUrl, closePlayer]);

  // Show the big record button when no audio is playing
  const showBigRecordButton = currentPlayingAudioUrl === null;
  
  return (
    <div className="flex flex-col h-full">
      {/* Header */}
      <motion.header
        initial={{ opacity: 0, y: 0 }}
        animate={{ opacity: 1, y: 0 }}
        className="safe-area-top py-4 px-4"
      >
        {/* Header content */}
        <div className="max-w-4xl mx-auto">
        <div className="flex items-center justify-between mb-4">
          <h1 className="text-2xl font-bold">AI Voice Notes</h1>         
        </div>
        </div>
      </motion.header>

      {/* Main Content - Vertically Centered */}
      <main className="flex-1 flex flex-col items-center justify-center px-4 pb-40 min-h-0">
        <div className="w-full max-w-2xl flex flex-col items-center">
          <div className="w-full max-w-md space-y-8 text-center">
          <AnimatePresence mode="wait">
            {!isRecording ? (
              <motion.div
                key="ready"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                className="space-y-6"
              >
                <h2 className="text-4xl font-bold text-foreground mb-4">Record</h2>
                <p className="text-xl text-muted-foreground mb-8">
                  Tap the record button to start
                </p>
                
                {/* Big Record Button for Record Screen - Only show when global button is hidden */}
                {showBigRecordButton && (
                  <motion.button
                    onClick={handleStartRecording}
                    whileTap={{ scale: 0.95 }}
                    className="w-24 h-24 rounded-full bg-red-500 hover:bg-red-400 flex items-center justify-center transition-colors duration-300 mx-auto"
                  >
                    <MicrophoneIcon className="w-10 h-10 text-white" />
                  </motion.button>
                )}
              </motion.div>
            ) : (
              <motion.div
                key="recording"
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -20 }}
                className="space-y-4"
              >
                <div className="w-16 h-16 mx-auto rounded-full bg-red-600/20 flex items-center justify-center mb-4">
                  <div className="w-4 h-4 bg-red-500 rounded-full animate-pulse" />
                </div>
                <h2 className="text-3xl font-bold text-foreground">Recording...</h2>
                <p className="text-muted-foreground">
                  {formatTime(recordingTime)} - {isPaused ? 'Paused' : 'Recording'}
                </p>
                
                {/* Recording Controls */}
                <div className="flex justify-center space-x-6 mt-8">
                  {/* Pause/Resume Button */}
                  <motion.button
                    onClick={isPaused ? resumeRecordingFlow : pauseRecordingFlow}
                    whileTap={{ scale: 0.95 }}
                    className={`w-14 h-14 rounded-full ${isPaused ? 'bg-green-500' : 'bg-yellow-500'} flex items-center justify-center`}
                  >
                    {isPaused ? (
                      <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 text-white" viewBox="0 0 20 20" fill="currentColor">
                        <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM9.555 7.168A1 1 0 008 8v4a1 1 0 001.555.832l3-2a1 1 0 000-1.664l-3-2z" clipRule="evenodd" />
                      </svg>
                    ) : (
                      <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 text-white" viewBox="0 0 20 20" fill="currentColor">
                        <path fillRule="evenodd" d="M18 10a8 8 0 11-16 0 8 8 0 0116 0zM7 8a1 1 0 012 0v4a1 1 0 11-2 0V8zm5-1a1 1 0 00-1 1v4a1 1 0 102 0V8a1 1 0 00-1-1z" clipRule="evenodd" />
                      </svg>
                    )}
                  </motion.button>
                  
                  {/* Stop Button */}
                  <motion.button
                    onClick={stopRecordingFlow}
                    whileTap={{ scale: 0.95 }}
                    className="w-14 h-14 rounded-full bg-red-600 flex items-center justify-center"
                  >
                    <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6 text-white" viewBox="0 0 20 20" fill="currentColor">
                      <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zM8 7a1 1 0 00-1 1v4a1 1 0 001 1h4a1 1 0 001-1V8a1 1 0 00-1-1H8z" clipRule="evenodd" />
                    </svg>
                  </motion.button>
                </div>
              </motion.div>
            )}
          </AnimatePresence>

        </div>
        </div>
      </main>
    </div>
  );
};