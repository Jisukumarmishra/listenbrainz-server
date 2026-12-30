import * as React from "react";
import NiceModal from "@ebay/nice-modal-react";
import { act, fireEvent, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import ImportJSPFPlaylistModal from "../../../src/user/playlists/components/ImportJSPFPlaylistModal";
import APIService from "../../../src/utils/APIService";
import { renderWithProviders } from "../../test-utils/rtl-test-utils";

const user = userEvent.setup({ applyAccept: false });
const firstFile = new File(
  [JSON.stringify({ playlist: { title: "First", track: [] } })],
  "first.jspf"
);

function renderImportModal() {
  const api = new APIService("");
  renderWithProviders(
    <NiceModal.Provider>
      <ImportJSPFPlaylistModal id="import-playlist" defaultVisible />
    </NiceModal.Provider>,
    { APIService: api }
  );
  return {
    api,
    input: screen.getByLabelText(/choose or drop a file/i),
    button: screen.getByRole("button", { name: "Import" }),
  };
}

describe("ImportJSPFPlaylistModal", () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it.each([
    { name: "broken.json", error: /error parsing JSON/i },
    { name: "notes.txt", error: /invalid file format/i },
  ])(
    "disables import when replacing a valid playlist with $name",
    async ({ name, error }) => {
      const { input, button } = renderImportModal();
      await user.upload(input, firstFile);
      await waitFor(() => expect(button).toBeEnabled());

      await user.upload(input, new File(["{"], name));
      expect(await screen.findByText(error)).toBeVisible();
      expect(button).toBeDisabled();
    }
  );

  it("imports only the new playlist after recovering from a read error", async () => {
    const { input, button, api } = renderImportModal();
    const second = { playlist: { title: "Second", track: [] } };
    const create = jest.spyOn(api, "createPlaylist").mockResolvedValue("id");
    jest
      .spyOn(api, "getPlaylist")
      .mockResolvedValue(new Response(JSON.stringify(second)));

    await user.upload(input, firstFile);
    await waitFor(() => expect(button).toBeEnabled());
    jest
      .spyOn(FileReader.prototype, "readAsText")
      .mockImplementationOnce(function fail(this: FileReader) {
        this.dispatchEvent(new ProgressEvent("error"));
      });
    await user.upload(input, new File([""], "unreadable.jspf"));
    expect(await screen.findByText(/could not read/i)).toBeVisible();
    expect(button).toBeDisabled();

    await user.upload(input, new File([JSON.stringify(second)], "second.json"));
    await waitFor(() => expect(button).toBeEnabled());
    expect(screen.queryByText(/could not read/i)).not.toBeInTheDocument();
    await user.click(button);
    expect(create).toHaveBeenCalledWith(expect.any(String), second);
  });

  it("keeps import disabled if the selection is cleared during a read", async () => {
    const { input, button } = renderImportModal();
    const reader = new FileReader();
    jest.spyOn(window, "FileReader").mockImplementationOnce(() => reader);
    const finished = new Promise((resolve) => {
      reader.addEventListener("loadend", resolve);
    });

    fireEvent.change(input, { target: { files: [firstFile] } });
    fireEvent.change(input, { target: { files: [] } });
    await act(async () => {
      await finished;
    });
    expect(button).toBeDisabled();
  });
});
