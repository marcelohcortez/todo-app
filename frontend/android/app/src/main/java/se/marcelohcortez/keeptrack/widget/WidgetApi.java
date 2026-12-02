package se.marcelohcortez.keeptrack.widget;

import java.io.IOException;
import java.io.UnsupportedEncodingException;
import java.net.URLEncoder;
import java.util.concurrent.TimeUnit;

import okhttp3.MediaType;
import okhttp3.OkHttpClient;
import okhttp3.Request;
import okhttp3.RequestBody;
import okhttp3.Response;

import org.json.JSONArray;
import org.json.JSONException;
import org.json.JSONObject;

/**
 * The KeepTrack API calls the widgets make, using the same routes and bearer token as the phone app
 * (docs/API.md). Every method blocks, so call them from a background thread only.
 */
public final class WidgetApi {

    /** The token is no longer accepted: the user has to sign in to the app again. */
    public static final class Unauthorized extends IOException {
        public Unauthorized() {
            super("Sign in to KeepTrack again");
        }
    }

    private static final MediaType JSON_TYPE = MediaType.get("application/json; charset=utf-8");
    private static final OkHttpClient CLIENT = new OkHttpClient.Builder()
            .connectTimeout(15, TimeUnit.SECONDS)
            .readTimeout(20, TimeUnit.SECONDS)
            .build();

    private final String base;
    private final String token;

    public WidgetApi(String base, String token) {
        this.base = base == null ? "" : base;
        this.token = token;
    }

    // ---- boards ----

    public JSONArray listBoards() throws IOException {
        JSONArray boards = call("GET", "/api/boards", null).optJSONArray("boards");
        return boards == null ? new JSONArray() : boards;
    }

    // ---- tasks ----

    /** One page of tasks: {tasks: [...], total: n}. boardId null means every board. */
    public JSONObject listTasks(String boardId, boolean showDone) throws IOException {
        StringBuilder path = new StringBuilder("/api/tasks?status=").append(showDone ? "all" : "active").append("&page=1");
        if (boardId != null) path.append("&boardId=").append(encode(boardId));
        return call("GET", path.toString(), null);
    }

    public void createTask(String title, String priority, String boardId) throws IOException {
        call("POST", "/api/tasks", json(
                "title", title,
                "priority", priority,
                "boardId", boardId == null ? JSONObject.NULL : boardId));
    }

    public void updateTask(String id, String title, String priority) throws IOException {
        call("PATCH", "/api/tasks/" + encode(id), json("title", title, "priority", priority));
    }

    public void setTaskCompleted(String id, boolean completed) throws IOException {
        call("PATCH", "/api/tasks/" + encode(id), json("completed", completed));
    }

    public void deleteTask(String id) throws IOException {
        call("DELETE", "/api/tasks/" + encode(id), null);
    }

    // ---- notes ----

    /** One page of notes, newest first: {notes: [...], total: n}. */
    public JSONObject listNotes() throws IOException {
        return call("GET", "/api/notes?page=1", null);
    }

    public void createNote(String body) throws IOException {
        call("POST", "/api/notes", json("body", body));
    }

    public void updateNote(String id, String body) throws IOException {
        call("PATCH", "/api/notes/" + encode(id), json("body", body));
    }

    public void deleteNote(String id) throws IOException {
        call("DELETE", "/api/notes/" + encode(id), null);
    }

    // ---- plumbing ----

    private JSONObject call(String method, String path, JSONObject body) throws IOException {
        if (base.isEmpty() || token == null) {
            throw new Unauthorized();
        }
        Request.Builder request = new Request.Builder()
                .url(base + path)
                .header("Authorization", "Bearer " + token)
                .header("Accept", "application/json");
        RequestBody requestBody = body == null ? null : RequestBody.create(body.toString(), JSON_TYPE);
        request.method(method, requestBody);

        try (Response response = CLIENT.newCall(request.build()).execute()) {
            String text = response.body() == null ? "" : response.body().string();
            if (response.code() == 401) {
                throw new Unauthorized();
            }
            if (!response.isSuccessful()) {
                throw new IOException(errorMessage(text, response.code()));
            }
            return text.isEmpty() ? new JSONObject() : new JSONObject(text);
        } catch (JSONException e) {
            throw new IOException("Unexpected answer from KeepTrack", e);
        }
    }

    private static String errorMessage(String text, int code) {
        try {
            String error = new JSONObject(text).optString("error", "");
            if (!error.isEmpty()) return error;
        } catch (JSONException ignored) {
            // Not JSON: fall through to the status code.
        }
        return "KeepTrack answered " + code;
    }

    private static String encode(String value) {
        try {
            // The Charset overload needs API 33; the app runs from API 24.
            return URLEncoder.encode(value, "UTF-8");
        } catch (UnsupportedEncodingException e) {
            throw new IllegalStateException(e);
        }
    }

    /** Builds a JSON object from alternating key and value arguments. */
    static JSONObject json(Object... keyValues) {
        JSONObject object = new JSONObject();
        try {
            for (int i = 0; i < keyValues.length; i += 2) {
                object.put((String) keyValues[i], keyValues[i + 1]);
            }
        } catch (JSONException e) {
            throw new IllegalArgumentException(e);
        }
        return object;
    }
}
