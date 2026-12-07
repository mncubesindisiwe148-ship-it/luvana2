package com.luvana.config;

import com.zaxxer.hikari.HikariConfig;
import com.zaxxer.hikari.HikariDataSource;
import java.net.URI;
import java.util.Arrays;
import java.util.stream.Collectors;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;

/**
 * Builds the PostgreSQL connection pool.
 *
 * DATABASE_URL may be either a provider style URL (postgresql://user:pass@host/db?sslmode=require,
 * which is what Neon, Render and Supabase hand out) or a JDBC URL (jdbc:postgresql://host:5432/db)
 * together with DB_USER and DB_PASSWORD.
 */
@Configuration
public class DataSourceConfig {

    @Bean
    public HikariDataSource dataSource(
            @Value("${DATABASE_URL:}") String url,
            @Value("${DB_USER:luvana}") String dbUser,
            @Value("${DB_PASSWORD:luvana}") String dbPassword,
            @Value("${DB_POOL_SIZE:5}") int poolSize) {

        HikariConfig cfg = new HikariConfig();
        String jdbcUrl;
        String user = dbUser;
        String password = dbPassword;

        if (url.startsWith("postgres://") || url.startsWith("postgresql://")) {
            URI uri = URI.create(url.replaceFirst("^postgres(ql)?://", "http://"));
            if (uri.getUserInfo() != null) {
                String[] parts = uri.getUserInfo().split(":", 2);
                user = parts[0];
                password = parts.length > 1 ? parts[1] : "";
            }
            int port = uri.getPort() == -1 ? 5432 : uri.getPort();
            String query = uri.getRawQuery() == null ? "" : Arrays.stream(uri.getRawQuery().split("&"))
                    .filter(p -> !p.startsWith("channel_binding="))
                    .collect(Collectors.joining("&"));
            jdbcUrl = "jdbc:postgresql://" + uri.getHost() + ":" + port + uri.getPath()
                    + (query.isEmpty() ? "" : "?" + query);
        } else if (url.startsWith("jdbc:")) {
            jdbcUrl = url;
        } else {
            jdbcUrl = "jdbc:postgresql://localhost:5432/luvana";
        }

        cfg.setJdbcUrl(jdbcUrl);
        cfg.setUsername(user);
        cfg.setPassword(password);
        cfg.setPoolName("luvana-pool");
        cfg.setMaximumPoolSize(poolSize);
        cfg.setMinimumIdle(0);
        // Serverless Postgres (Neon free tier) drops idle connections, so recycle them early.
        cfg.setIdleTimeout(120_000);
        cfg.setMaxLifetime(240_000);
        cfg.setConnectionTimeout(30_000);
        return new HikariDataSource(cfg);
    }
}
