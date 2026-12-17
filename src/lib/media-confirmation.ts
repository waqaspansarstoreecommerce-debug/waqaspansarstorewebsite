export async function confirmMediaAssetDeletion(
  assetName: string,
  confirm: (message: string) => boolean,
  deleteRequest: () => Promise<void>,
): Promise<boolean> {
  if (!confirm(`Delete ${assetName}?`)) return false;
  await deleteRequest();
  return true;
}
