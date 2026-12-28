import { useSyncStore } from '../sync/syncStore'

/** True until the server has said which Kametis there are: until then "not on this phone" is not "not there". */
export const useAwaitingServer = () => useSyncStore((state) => state.awaitingServer)
