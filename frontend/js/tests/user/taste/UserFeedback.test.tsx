import * as React from "react";
import fetchMock from "jest-fetch-mock";
import { act, screen, waitFor } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import UserFeedback, {
  UserFeedbackProps,
} from "../../../src/user/taste/components/UserFeedback";
import * as userFeedbackProps from "../../__mocks__/userFeedbackProps.json";
import * as userFeedbackAPIResponse from "../../__mocks__/userFeedbackAPIResponse.json";
import { ReactQueryWrapper } from "../../test-react-query";
import { renderWithProviders } from "../../test-utils/rtl-test-utils";
import APIService from "../../../src/utils/APIService";

const { totalCount, user, feedback } = userFeedbackProps;

const userEventSession = userEvent.setup();
jest.unmock("react-toastify");

// Typescript does not like the "score“ field
const typedFeedback = feedback as FeedbackResponseWithTrackMetadata[];

const props: UserFeedbackProps = {
  totalCount,
  user,
  feedback: typedFeedback,
};

// Font Awesome generates a random hash ID for each icon everytime.
// Mocking Math.random() fixes this
// https://github.com/FortAwesome/react-fontawesome/issues/194#issuecomment-627235075
jest.spyOn(global.Math, "random").mockImplementation(() => 0);

describe("UserFeedback", () => {
  beforeAll(() => {
    fetchMock.enableMocks();
  });

  it("renders ListenCard items for each feedback item", async () => {
    renderWithProviders(
      <UserFeedback {...props} />,
      {},
      {
        wrapper: ReactQueryWrapper,
      }
    );
    const listensContainer = screen.getByTestId("userfeedback-listens");
    expect(listensContainer).toBeInTheDocument();
    expect(screen.getAllByTestId("listen")).toHaveLength(15);
  });

  it("does not render ListenCard items for feedback item without track name", async () => {
    const withoutTrackNameProps = {
      ...props,
      feedback: [
        {
          created: 1631778335,
          recording_msid: "8aa379ad-852e-4794-9c01-64959f5d0b17",
          score: 1,
          track_metadata: {
            additional_info: {
              recording_mbid: "9812475d-c800-4f29-8a9a-4ac4af4b4dfd",
              release_mbid: "17276c50-dd38-4c62-990e-186ef0ff36f4",
            },
            artist_name: "Hobocombo",
            release_name: "",
            track_name: "Bird's lament",
          },
          user_id: "mr_monkey",
        },
        {
          created: 1631553259,
          recording_msid: "edfa0bb9-a58c-406c-9f7c-f16741443f9c",
          score: 1,
          track_metadata: null,
          user_id: "mr_monkey",
        },
      ],
    };
    renderWithProviders(
      <UserFeedback {...(withoutTrackNameProps as UserFeedbackProps)} />,
      {},
      {
        wrapper: ReactQueryWrapper,
      }
    );
    const listensContainer = screen.getByTestId("userfeedback-listens");
    expect(listensContainer).toBeInTheDocument();
    expect(screen.getAllByTestId("listen")).toHaveLength(1);
  });

  describe("getFeedbackItemsFromAPI", () => {
    function renderFeedback(
      initialProps: UserFeedbackProps = {
        ...props,
        feedback: typedFeedback.slice(0, 1),
        totalCount: 26,
      }
    ) {
      const api = new APIService("");
      const getFeedback = jest.spyOn(api, "getFeedbackForUser");
      renderWithProviders(
        <UserFeedback {...initialProps} />,
        { APIService: api },
        { wrapper: ReactQueryWrapper }
      );
      return { getFeedback };
    }

    it("ignores a late Hated response after switching back to Loved", async () => {
      const { getFeedback } = renderFeedback();
      let finishHated!: () => void;
      const hated = new Promise<void>((resolve) => {
        finishHated = resolve;
      });
      getFeedback
        .mockImplementationOnce(async () => {
          await hated;
          return { feedback: [], total_count: 0 };
        })
        .mockResolvedValueOnce({
          feedback: typedFeedback.slice(0, 2),
          total_count: 26,
        });

      await userEventSession.click(
        screen.getByRole("button", { name: /Hated/ })
      );
      await userEventSession.click(
        screen.getByRole("button", { name: /Loved/ })
      );
      await waitFor(() =>
        expect(screen.getAllByTestId("listen")).toHaveLength(2)
      );
      await act(async () => finishHated());

      expect(screen.getAllByTestId("listen")).toHaveLength(2);
      expect(screen.getByTitle("Load more…")).toBeEnabled();
    });

    it("keeps the previous filter and page when switching filters fails", async () => {
      const { getFeedback } = renderFeedback();
      getFeedback
        .mockRejectedValueOnce(new Error("Request failed"))
        .mockResolvedValueOnce({ feedback: [], total_count: 26 });

      await userEventSession.click(
        screen.getByRole("button", { name: /Hated/ })
      );
      expect(
        screen.getByRole("button", { name: /Loved/, pressed: true })
      ).toBeInTheDocument();
      expect(screen.getAllByTestId("listen")).toHaveLength(1);
      await userEventSession.click(screen.getByTitle("Load more…"));
      expect(getFeedback).toHaveBeenLastCalledWith(user.name, 25, 25, 1);
    });

    it("prevents overlapping page requests and ignores an obsolete page error", async () => {
      const { getFeedback } = renderFeedback();
      let failPage!: (error: Error) => void;
      const page = new Promise<never>((_, reject) => {
        failPage = reject;
      });
      getFeedback
        .mockReturnValueOnce(page)
        .mockResolvedValueOnce({ feedback: [], total_count: 0 });
      const loadMore = screen.getByTitle("Load more…");
      await userEventSession.click(loadMore);
      expect(loadMore).toBeDisabled();
      await userEventSession.click(loadMore);
      expect(getFeedback).toHaveBeenCalledTimes(1);

      await userEventSession.click(
        screen.getByRole("button", { name: /Hated/ })
      );
      expect(
        await screen.findByText("No hated tracks to show yet")
      ).toBeInTheDocument();
      await act(async () => failPage(new Error("Old page failed")));
      expect(screen.queryByText(/Old page failed/)).not.toBeInTheDocument();
    });

    it("refreshes the list and page count when the active filter is clicked", async () => {
      const { getFeedback } = renderFeedback(props);
      getFeedback.mockResolvedValueOnce(userFeedbackAPIResponse);

      // Initially set to 1 page (15 listens), after API response should be 2 pages
      const loadMoreButton = await screen.findByTitle("Load more…");
      expect(loadMoreButton).toHaveTextContent("No more feedback to show");
      expect(loadMoreButton).toBeDisabled();

      expect(screen.getAllByTestId("listen")).toHaveLength(15);
      // Click the "loved" pill button even though we are already on "loved"
      // to trigger an API call
      const lovedButton = await screen.findByRole("button", { name: /Loved/m });
      await userEventSession.click(lovedButton);

      expect(loadMoreButton).not.toBeDisabled();
      expect(screen.getAllByTestId("listen")).toHaveLength(25);
    });
  });
});
