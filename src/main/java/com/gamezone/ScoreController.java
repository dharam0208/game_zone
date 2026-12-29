package com.gamezone;

import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.util.Map;
import java.util.Properties;
import java.util.TreeMap;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.server.ResponseStatusException;

@RestController
@RequestMapping("/api/scores")
public class ScoreController {
    public record Score(String name, String board, int score) {}

    private final Path file;
    private final Properties data = new Properties();

    public ScoreController(@Value("${scores.file:data/scores.properties}") String path) throws IOException {
        file = Path.of(path);
        if (Files.exists(file)) {
            try (var in = Files.newInputStream(file)) { data.load(in); }
        }
    }

    @GetMapping
    public synchronized Map<String, Integer> all() {
        var out = new TreeMap<String, Integer>();
        data.forEach((k, v) -> out.put((String) k, Integer.parseInt((String) v)));
        return out;
    }

    @PostMapping
    public synchronized void save(@RequestBody Score s) throws IOException {
        if (s.name() == null || s.board() == null
                || !s.name().matches("[A-Za-z0-9 ]{1,16}")
                || !s.board().matches("(merge|snake|ttt|memory|chess)-[0-2]")
                || s.score() < 1 || s.score() > 10_000_000) {
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        }
        String key = s.board() + "|" + s.name();
        if (!data.containsKey(key) && data.size() >= 2000) return;
        boolean lowerWins = s.board().startsWith("memory");
        data.merge(key, String.valueOf(s.score()), (old, now) -> {
            int a = Integer.parseInt((String) old), b = Integer.parseInt((String) now);
            return String.valueOf(lowerWins ? Math.min(a, b) : Math.max(a, b));
        });
        if (file.getParent() != null) Files.createDirectories(file.getParent());
        try (var out = Files.newOutputStream(file)) { data.store(out, "scores"); }
    }
}
