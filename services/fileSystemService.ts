
// Service to manage File System Access API for local workspace

let workspaceHandle: FileSystemDirectoryHandle | null = null;
let jianyingHandle: FileSystemDirectoryHandle | null = null;

export const fileFileSystem = {
  /**
   * Checks if we have a valid workspace handle in memory
   */
  hasHandle: () => {
    return workspaceHandle !== null;
  },

  hasJianyingHandle: () => {
    return jianyingHandle !== null;
  },

  /**
   * Request the user to select the generic workspace directory
   */
  selectWorkspace: async (): Promise<string | null> => {
    if (!('showDirectoryPicker' in window)) {
      alert("您的浏览器不支持 File System Access API，无法直接写入本地文件。请使用 Chrome 或 Edge 浏览器（PC端）。");
      return null;
    }

    try {
      // @ts-ignore
      workspaceHandle = await window.showDirectoryPicker({
        mode: 'readwrite',
        id: 'novelviz_workspace', // browser remembers this ID
        startIn: 'documents'
      });
      return workspaceHandle ? workspaceHandle.name : null;
    } catch (error) {
      console.error("Directory selection cancelled or failed", error);
      return null;
    }
  },

  /**
   * Request the user to select the Jianying Drafts directory
   */
  selectJianyingWorkspace: async (): Promise<string | null> => {
    if (!('showDirectoryPicker' in window)) {
      alert("您的浏览器不支持 File System Access API。");
      return null;
    }

    try {
      // @ts-ignore
      jianyingHandle = await window.showDirectoryPicker({
        mode: 'readwrite',
        id: 'novelviz_jianying',
        startIn: 'documents'
      });
      return jianyingHandle ? jianyingHandle.name : null;
    } catch (error) {
      console.error("Jianying directory selection cancelled", error);
      return null;
    }
  },

  getJianyingHandle: () => jianyingHandle,

  /**
   * Save a file to the workspace
   */
  saveFile: async (folder: string, filename: string, blob: Blob) => {
    if (!workspaceHandle) return;

    try {
      // 1. Get or Create Subfolder
      const subDir = await workspaceHandle.getDirectoryHandle(folder, { create: true });
      
      // 2. Create File Handle
      const fileHandle = await subDir.getFileHandle(filename, { create: true });
      
      // 3. Write
      // @ts-ignore
      const writable = await fileHandle.createWritable();
      await writable.write(blob);
      await writable.close();
      
      console.log(`Saved ${filename} to ${folder}`);
    } catch (error) {
      console.error(`Failed to save file ${filename}`, error);
    }
  },

  /**
   * Save plain text/json content to workspace root
   */
  saveText: async (filename: string, content: string) => {
    if (!workspaceHandle) return;
    try {
        const fileHandle = await workspaceHandle.getFileHandle(filename, { create: true });
        // @ts-ignore
        const writable = await fileHandle.createWritable();
        await writable.write(content);
        await writable.close();
    } catch (error) {
        console.error("Failed to save text config", error);
    }
  }
};
