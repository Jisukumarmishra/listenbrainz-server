import * as React from "react";
import NiceModal from "@ebay/nice-modal-react";
import { screen, waitFor, within } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import ReportUserButton from "../../src/report-user/ReportUser";
import APIService from "../../src/utils/APIService";
import { renderWithProviders } from "../test-utils/rtl-test-utils";

const api = new APIService("");

function reportButton(name: string, alreadyReported = false) {
  return (
    <NiceModal.Provider>
      <ReportUserButton user={{ name }} alreadyReported={alreadyReported} />
    </NiceModal.Provider>
  );
}

describe("ReportUserButton", () => {
  afterEach(() => {
    jest.restoreAllMocks();
  });

  it("keeps the reason after a failure and lets the user edit and retry", async () => {
    const user = userEvent.setup();
    const report = jest
      .spyOn(api, "reportUser")
      .mockRejectedValueOnce(new Error("Try again later"))
      .mockResolvedValue(undefined);
    const { rerender } = renderWithProviders(reportButton("Listener"), {
      APIService: api,
    });
    await user.click(screen.getByRole("button", { name: "Report User" }));
    const dialog = await screen.findByRole("dialog");
    const reason = within(dialog).getByLabelText("Reason");
    const submit = within(dialog).getByRole("button", { name: "Report user" });
    await user.type(reason, "  Example reason  ");
    await user.click(submit);

    expect(await within(dialog).findByRole("alert")).toHaveTextContent(
      "Try again later"
    );
    expect(report).toHaveBeenCalledWith("Listener", "Example reason");
    expect(reason).toHaveValue("  Example reason  ");
    expect(submit).toBeEnabled();

    await user.clear(reason);
    await user.type(reason, "Updated reason");
    await user.click(submit);
    expect(report).toHaveBeenLastCalledWith("Listener", "Updated reason");
    await waitFor(() =>
      expect(screen.queryByRole("dialog")).not.toBeInTheDocument()
    );
    expect(
      screen.getByRole("button", { name: "Report Submitted" })
    ).toBeDisabled();

    rerender(reportButton("OtherListener"));
    expect(screen.getByRole("button", { name: "Report User" })).toBeEnabled();
  });

  it("prevents duplicate submissions while a report is pending", async () => {
    const user = userEvent.setup();
    let finish!: () => void;
    const pending = new Promise<void>((resolve) => {
      finish = resolve;
    });
    const report = jest.spyOn(api, "reportUser").mockReturnValue(pending);
    renderWithProviders(reportButton("Listener"), { APIService: api });
    await user.click(screen.getByRole("button", { name: "Report User" }));
    const dialog = await screen.findByRole("dialog");
    const submit = within(dialog).getByRole("button", { name: "Report user" });
    await user.click(submit);
    expect(submit).toBeDisabled();
    expect(within(dialog).getByLabelText("Reason")).toBeDisabled();
    await user.click(submit);
    expect(report).toHaveBeenCalledTimes(1);
    expect(report).toHaveBeenCalledWith("Listener", "");
    finish();
    expect(
      await screen.findByRole("button", { name: "Report Submitted" })
    ).toBeDisabled();
  });

  it("disables reporting when the user has already been reported", () => {
    renderWithProviders(reportButton("Listener", true));
    expect(
      screen.getByRole("button", { name: "Report Submitted" })
    ).toBeDisabled();
  });
});
