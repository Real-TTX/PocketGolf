using MatGame.Sdk;
using Microsoft.Extensions.Hosting;
using Microsoft.Extensions.Logging;
using Npgsql;

namespace PocketGolf.Web;

internal sealed class ResultStore(string connectionString) : IAsyncDisposable
{
    private readonly NpgsqlDataSource database = NpgsqlDataSource.Create(connectionString);
    // Account deletion and delayed result writes must agree even if the last putt and deletion coincide.
    private readonly SemaphoreSlim writes = new(1, 1);
    private readonly HashSet<long> deletedAccounts = [];

    public async Task InitializeAsync(CancellationToken ct)
    {
        await using var command = database.CreateCommand("""
            CREATE SCHEMA IF NOT EXISTS pocketgolf;
            CREATE TABLE IF NOT EXISTS pocketgolf."RoundScore" (
                "Round" uuid NOT NULL,
                "AccountId" bigint NOT NULL,
                "Course" text NOT NULL,
                "Strokes" integer NOT NULL,
                "Won" boolean NOT NULL,
                "CreateDate" timestamptz NOT NULL DEFAULT now(),
                PRIMARY KEY ("Round", "AccountId")
            );
            CREATE INDEX IF NOT EXISTS "RoundScore_AccountId" ON pocketgolf."RoundScore" ("AccountId");
            """);
        await command.ExecuteNonQueryAsync(ct);
    }

    public async Task SaveAsync(RoundResult result, CancellationToken ct)
    {
        await writes.WaitAsync(ct);
        try
        {
            await using var connection = await database.OpenConnectionAsync(ct);
            await using var transaction = await connection.BeginTransactionAsync(ct);
            foreach (var row in result.Scores.Where(s => !deletedAccounts.Contains(s.AccountId)))
            {
                await using var insert = new NpgsqlCommand("""
                    INSERT INTO pocketgolf."RoundScore" ("Round","AccountId","Course","Strokes","Won")
                    VALUES ($1,$2,$3,$4,$5) ON CONFLICT DO NOTHING
                    """, connection, transaction);
                insert.Parameters.AddWithValue(result.Round);
                insert.Parameters.AddWithValue(row.AccountId);
                insert.Parameters.AddWithValue(result.Course);
                insert.Parameters.AddWithValue(row.Strokes);
                insert.Parameters.AddWithValue(row.Won);
                await insert.ExecuteNonQueryAsync(ct);
            }
            await transaction.CommitAsync(ct);
        }
        finally { writes.Release(); }
    }

    public async Task<GameProfile?> ProfileAsync(long accountId, CancellationToken ct)
    {
        await using var command = database.CreateCommand("""
            SELECT COUNT(*)::int, COUNT(*) FILTER (WHERE "Won")::int FROM pocketgolf."RoundScore" WHERE "AccountId" = $1
            """);
        command.Parameters.AddWithValue(accountId);
        await using var reader = await command.ExecuteReaderAsync(ct);
        await reader.ReadAsync(ct);
        int rounds = reader.GetInt32(0), wins = reader.GetInt32(1);
        return rounds == 0 ? null : new(1 + wins, $"{rounds} gespielt · {wins} gewonnen");
    }

    public async Task DeleteAsync(long accountId, CancellationToken ct)
    {
        await writes.WaitAsync(ct);
        try
        {
            deletedAccounts.Add(accountId);
            await using var command = database.CreateCommand("""DELETE FROM pocketgolf."RoundScore" WHERE "AccountId" = $1""");
            command.Parameters.AddWithValue(accountId);
            await command.ExecuteNonQueryAsync(ct);
        }
        finally { writes.Release(); }
    }

    public ValueTask DisposeAsync() => database.DisposeAsync();
}

internal sealed class ResultWriter(RoomRegistry rooms, ResultStore store, ILogger<ResultWriter> log) : BackgroundService
{
    protected override async Task ExecuteAsync(CancellationToken stoppingToken)
    {
        using var timer = new PeriodicTimer(TimeSpan.FromSeconds(1));
        while (await timer.WaitForNextTickAsync(stoppingToken))
        {
            try
            {
                while (rooms.NextResult() is { } result)
                {
                    await store.SaveAsync(result, stoppingToken);
                    rooms.Acknowledge(result.Round);
                }
            }
            catch (Exception e) when (!stoppingToken.IsCancellationRequested)
            {
                log.LogWarning(e, "PocketGolf will retry saving the finished round.");
            }
        }
    }
}
