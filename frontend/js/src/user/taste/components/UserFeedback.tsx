/* eslint-disable jsx-a11y/anchor-is-valid,camelcase */

import * as React from "react";

import { IconProp } from "@fortawesome/fontawesome-svg-core";
import { faHeart, faHeartCrack } from "@fortawesome/free-solid-svg-icons";
import { FontAwesomeIcon } from "@fortawesome/react-fontawesome";
import { toast } from "react-toastify";
import GlobalAppContext from "../../../utils/GlobalAppContext";
import Pill from "../../../components/Pill";
import ListenCard from "../../../common/listens/ListenCard";
import Loader from "../../../components/Loader";
import { ToastMsg } from "../../../notifications/Notifications";
import { getRecordingMBID, getRecordingMSID } from "../../../utils/utils";

export type UserFeedbackProps = {
  feedback?: Array<FeedbackResponseWithTrackMetadata>;
  totalCount: number;
  user: ListenBrainzUser;
};

export interface UserFeedbackState {
  feedback: Array<FeedbackResponseWithTrackMetadata>;
  pendingScore?: ListenFeedBack;
  noMoreFeedback: boolean;
  page: number;
  selectedFeedbackScore: ListenFeedBack;
}

export default class UserFeedback extends React.Component<
  UserFeedbackProps,
  UserFeedbackState
> {
  static contextType = GlobalAppContext;
  static RecordingMetadataToListenFormat = (
    feedbackItem: FeedbackResponseWithTrackMetadata
  ): Listen => {
    return {
      listened_at: feedbackItem.created ?? 0,
      track_metadata: { ...feedbackItem.track_metadata },
    };
  };

  declare context: React.ContextType<typeof GlobalAppContext>;
  private DEFAULT_ITEMS_PER_PAGE = 25;
  private feedbackRequestId = 0;

  constructor(props: UserFeedbackProps) {
    super(props);
    const { totalCount, feedback } = props;
    const maxPage = Math.ceil(totalCount / this.DEFAULT_ITEMS_PER_PAGE);
    this.state = {
      page: 1,
      feedback: feedback?.slice(0, this.DEFAULT_ITEMS_PER_PAGE) || [],
      selectedFeedbackScore: feedback?.[0]?.score ?? 1,
      noMoreFeedback: maxPage <= 1,
    };
  }

  handleLoadMore = async () => {
    const {
      page,
      noMoreFeedback,
      pendingScore,
      selectedFeedbackScore,
    } = this.state;
    if (pendingScore !== undefined || noMoreFeedback) {
      return;
    }

    await this.getFeedbackItemsFromAPI(page + 1, selectedFeedbackScore);
  };

  getFeedbackItemsFromAPI = async (page: number, score: ListenFeedBack) => {
    const { user } = this.props;
    const { APIService } = this.context;
    const { feedback } = this.state;
    // A filter change can supersede a previous filter or "Load more" request.
    this.feedbackRequestId += 1;
    const requestId = this.feedbackRequestId;
    this.setState({ pendingScore: score });

    try {
      const offset = (page - 1) * this.DEFAULT_ITEMS_PER_PAGE;
      const count = this.DEFAULT_ITEMS_PER_PAGE;
      const feedbackResponse = await APIService.getFeedbackForUser(
        user.name,
        offset,
        count,
        score
      );

      if (requestId !== this.feedbackRequestId) {
        return;
      }

      const items = feedbackResponse?.feedback ?? [];
      const totalCount = parseInt(feedbackResponse?.total_count ?? "0", 10);
      const newMaxPage = Math.ceil(totalCount / this.DEFAULT_ITEMS_PER_PAGE);
      this.setState({
        pendingScore: undefined,
        selectedFeedbackScore: score,
        page,
        noMoreFeedback: !items.length || page >= newMaxPage,
        feedback: page === 1 ? items : feedback.concat(items),
      });
    } catch (error) {
      if (requestId !== this.feedbackRequestId) {
        return;
      }
      this.setState({ pendingScore: undefined });
      toast.warn(
        <ToastMsg
          title="We could not load love/hate feedback"
          message={
            <>
              Something went wrong when we tried to load your loved/hated
              recordings, please try again or contact us if the problem
              persists.
              <br />
              <strong>
                {error.name}: {error.message}
              </strong>
            </>
          }
        />,
        { toastId: "load-feedback-error" }
      );
    }
  };

  render() {
    const {
      feedback,
      pendingScore,
      noMoreFeedback,
      selectedFeedbackScore,
    } = this.state;
    const loading = pendingScore !== undefined;
    const activeScore = pendingScore ?? selectedFeedbackScore;
    const switchingFilter = activeScore !== selectedFeedbackScore;
    const listensFromFeedback: BaseListenFormat[] = feedback
      // remove feedback items for which track metadata wasn't found. this usually means bad
      // msid or mbid data was submitted by the user.
      .filter((item) => item?.track_metadata)
      .map((feedbackItem) =>
        UserFeedback.RecordingMetadataToListenFormat(feedbackItem)
      );

    return (
      <div>
        <div className="listen-header pills">
          <Pill
            active={activeScore === 1}
            aria-pressed={activeScore === 1}
            type="secondary"
            onClick={() => this.getFeedbackItemsFromAPI(1, 1)}
          >
            <FontAwesomeIcon icon={faHeart as IconProp} /> Loved
          </Pill>
          <Pill
            active={activeScore === -1}
            aria-pressed={activeScore === -1}
            type="secondary"
            onClick={() => this.getFeedbackItemsFromAPI(1, -1)}
          >
            <FontAwesomeIcon icon={faHeartCrack as IconProp} /> Hated
          </Pill>
        </div>
        {(switchingFilter || !feedback.length) && loading && (
          <Loader isLoading />
        )}
        {!loading && !feedback.length && (
          <div className="lead text-center">
            <p>
              No {selectedFeedbackScore === 1 ? "loved" : "hated"} tracks to
              show yet
            </p>
          </div>
        )}
        {!switchingFilter && feedback.length > 0 && (
          <div>
            <div
              style={{
                height: 0,
                position: "sticky",
                top: "50%",
                zIndex: 1,
              }}
            >
              <Loader isLoading={loading} />
            </div>
            <div
              id="listens"
              role="list"
              data-testid="userfeedback-listens"
              style={{ opacity: loading ? "0.4" : "1" }}
            >
              {listensFromFeedback.map((listen) => {
                const recording_msid = getRecordingMSID(listen);
                const recording_mbid = getRecordingMBID(listen);
                return (
                  <ListenCard
                    showUsername={false}
                    showTimestamp
                    key={`${listen.listened_at}-${recording_msid}-${recording_mbid}`}
                    listen={listen}
                  />
                );
              })}
            </div>
            <button
              className={`mt-4 btn w-100 ${
                noMoreFeedback ? "btn-secondary" : "btn-info"
              }`}
              disabled={loading || noMoreFeedback}
              type="button"
              onClick={this.handleLoadMore}
              title="Load more…"
            >
              {noMoreFeedback ? "No more feedback to show" : "Load more…"}
            </button>
          </div>
        )}
      </div>
    );
  }
}
